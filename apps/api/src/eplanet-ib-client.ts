/** ePlanet Brokers IB API v1.0 — read-only server client.
 * No trading, funding, challenge-verdict or copy-trade verification.
 * Secret values are never serialized into results or thrown errors.
 */
const IB_HOST = 'https://core.eplanetbrokers.com';
const IB_VERSION = '1.0.0';
const MAX_BODY = 1024 * 1024;

export class EplanetIbError extends Error {
  readonly code: string;
  readonly httpStatus: number;
  constructor(code: string, httpStatus = 502) {
    super(code);
    this.code=code; this.httpStatus=httpStatus;
    this.name = 'EplanetIbError';
  }
}

type Fetcher = typeof fetch;
type SessionResult = { status: 'connected'|'two_factor_required'|'not_configured' };
type JsonObject = Record<string, unknown>;

function isObject(x: unknown): x is JsonObject {
  return x !== null && typeof x === 'object' && !Array.isArray(x);
}
function valueObject(data: unknown): JsonObject {
  if (!isObject(data)) throw new EplanetIbError('ib_invalid_json_shape');
  return data;
}
function bearer(data: JsonObject): string {
  // Documentation promises a top-level accessToken.
  const token = data.accessToken;
  if (typeof token !== 'string' || token.length < 8 || token.length > 8192)
    throw new EplanetIbError('ib_access_token_missing');
  return token;
}
function expiration(data: JsonObject): number {
  if (typeof data.expDate === 'string') {
    const d = Date.parse(data.expDate);
    if (Number.isFinite(d)) return d;
  }
  if (typeof data.exp === 'number' && Number.isFinite(data.exp))
    return data.exp > 1e12 ? data.exp : data.exp * 1000;
  return Date.now() + 5 * 60 * 1000; // conservative when server omits expiry
}
function validDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
}

export class EplanetIbClient {
  private readonly env: NodeJS.ProcessEnv;
  private readonly fetcher: Fetcher;
  private token = '';
  private expiresAt = 0;
  private verified = false;
  private pending2fa = false;
  private cookies = new Map<string,string>();
  private fetching: Promise<SessionResult> | null = null;
  private otpFailures = 0;
  private lastOtpFailure = 0;

  constructor(
    env: NodeJS.ProcessEnv = process.env,
    fetcher: Fetcher = fetch
  ) {
    this.env=env; this.fetcher=fetcher;
    const preset = (env.EPLANET_IB_ACCESS_TOKEN || '').trim();
    if (preset) {
      this.token = preset;
      this.expiresAt = Number.POSITIVE_INFINITY;
    }
  }

  status() {
    return {
      configured: Boolean(this.token || (this.env.EPLANET_IB_EMAIL && this.env.EPLANET_IB_PASSWORD)),
      authenticated: Boolean(this.verified && this.token && Date.now() < this.expiresAt - 30000),
      twoFactorRequired: this.pending2fa,
      mode: this.env.EPLANET_IB_ACCESS_TOKEN ? 'access_token' : 'login'
    };
  }

  private rememberCookies(response: Response) {
    const lines = response.headers.getSetCookie?.() || [];
    for (const line of lines) {
      const first = line.split(';', 1)[0]?.trim() || '';
      const match = /^([!#$%&'*+.^_`|~0-9A-Za-z-]+)=([^\r\n;]*)$/.exec(first);
      if (!match) continue;
      if (match[2]) this.cookies.set(match[1], match[2]);
      else this.cookies.delete(match[1]);
    }
  }

  private async request(
    method: 'GET'|'POST', path: string, body?: JsonObject,
    options: { auth?: boolean; allow202?: boolean } = {}
  ): Promise<{ status: number; data: JsonObject }> {
    if (!/^\/client-api\/(?:login|2fa-check|ib\/[A-Za-z0-9/_-]+)$/.test(path))
      throw new EplanetIbError('ib_endpoint_not_allowlisted', 400);
    const url = new URL(path, IB_HOST);
    url.searchParams.set('version', IB_VERSION);
    const headers: Record<string,string> = { accept: 'application/json' };
    if (body) headers['content-type'] = 'application/json';
    if (options.auth) {
      if (!this.token) throw new EplanetIbError('ib_not_authenticated', 409);
      headers.authorization = `Bearer ${this.token}`;
    }
    if (this.cookies.size)
      headers.cookie = [...this.cookies].map(([k,v])=>`${k}=${v}`).join('; ');
    let response: Response;
    try {
      response = await this.fetcher(url, {
        method, headers, redirect: 'error',
        ...(body ? {body: JSON.stringify(body)} : {}),
        signal: AbortSignal.timeout(9000)
      });
    } catch {
      throw new EplanetIbError('ib_network_error', 503);
    }
    this.rememberCookies(response);
    if (response.status === 401 || response.status === 403) {
      this.token = ''; this.expiresAt = 0; this.verified = false;
      throw new EplanetIbError('ib_access_denied', 502);
    }
    if (response.status !== 200 && !(options.allow202 && response.status === 202))
      throw new EplanetIbError(`ib_http_${response.status}`, 502);
    const declaredSize = Number(response.headers.get('content-length') || 0);
    if (declaredSize > MAX_BODY) throw new EplanetIbError('ib_response_too_large');
    let text: string;
    try { text = await response.text(); }
    catch { throw new EplanetIbError('ib_unreadable_response'); }
    if (text.length > MAX_BODY) throw new EplanetIbError('ib_response_too_large');
    try { return {status: response.status, data: valueObject(JSON.parse(text))}; }
    catch (err) {
      if (err instanceof EplanetIbError) throw err;
      throw new EplanetIbError('ib_not_json');
    }
  }

  async connect(): Promise<SessionResult> {
    if (this.status().authenticated) return {status:'connected'};
    if (this.token && Date.now() < this.expiresAt - 30000) {
      // A supplied bearer token is not deemed valid until the broker confirms it.
      const url = new URL('/client-api/ib/links', IB_HOST);
      url.searchParams.set('version', IB_VERSION);
      await this.reportQuery(url);
      return {status:'connected'};
    }
    if (this.pending2fa) return {status:'two_factor_required'};
    if (!this.env.EPLANET_IB_EMAIL || !this.env.EPLANET_IB_PASSWORD)
      return {status:'not_configured'};
    if (this.fetching) return this.fetching;
    this.fetching = this.login();
    try { return await this.fetching; } finally { this.fetching = null; }
  }

  private async login(): Promise<SessionResult> {
    const result = await this.request('POST', '/client-api/login', {
      email: this.env.EPLANET_IB_EMAIL!,
      password: this.env.EPLANET_IB_PASSWORD!,
      rememberMe: true
    }, {allow202: true});
    if (result.status === 202) {
      this.pending2fa = true;
      return {status:'two_factor_required'};
    }
    this.token = bearer(result.data);
    this.verified = true;
    this.expiresAt = expiration(result.data);
    this.pending2fa = false;
    return {status:'connected'};
  }

  async verify2fa(code: string): Promise<SessionResult> {
    if (!/^\d{4,10}$/.test(code)) throw new EplanetIbError('ib_invalid_otp', 400);
    if (!this.pending2fa) throw new EplanetIbError('ib_2fa_not_pending', 409);
    if (this.otpFailures >= 3 && Date.now() - this.lastOtpFailure < 5 * 60 * 1000)
      throw new EplanetIbError('ib_2fa_cooldown', 429);
    try {
      const result = await this.request('POST', '/client-api/2fa-check', {
        _auth_code: code,
        _trusted: 'on',
        rememberMe: true
      });
      this.token = bearer(result.data);
      this.verified = true;
      this.expiresAt = expiration(result.data);
      this.pending2fa = false;
      this.otpFailures = 0;
      return {status:'connected'};
    } catch (error) {
      this.otpFailures++;
      this.lastOtpFailure = Date.now();
      throw error;
    }
  }

  private async report(path: string, params?: Record<string,string>) {
    const auth = await this.connect();
    if (auth.status !== 'connected') throw new EplanetIbError(
      auth.status === 'two_factor_required' ? 'ib_2fa_required' : 'ib_not_configured',
      auth.status === 'two_factor_required' ? 409 : 503
    );
    // Fully static paths only. No arbitrary host, URL or user-controllable path.
    const allowed = new Set([
      '/client-api/ib/links',
      '/client-api/ib/links/landing-pages',
      '/client-api/ib/performance-dashboard'
    ]);
    if (!allowed.has(path)) throw new EplanetIbError('ib_endpoint_not_allowlisted', 400);
    const url = new URL(path, IB_HOST);
    url.searchParams.set('version', IB_VERSION);
    for (const [key,val] of Object.entries(params || {})) url.searchParams.set(key, val);
    // request() takes a path, so create a safe extension only for known query keys.
    // The actual query builder is below; it never accepts an arbitrary URL.
    return this.reportQuery(url);
  }

  private async reportQuery(url: URL): Promise<JsonObject> {
    if (url.origin !== IB_HOST) throw new EplanetIbError('ib_bad_origin',400);
    const path = url.pathname;
    const permitted = new Set([
      '/client-api/ib/links',
      '/client-api/ib/links/landing-pages',
      '/client-api/ib/performance-dashboard'
    ]);
    if (!permitted.has(path)) throw new EplanetIbError('ib_endpoint_not_allowlisted',400);
    const headers: Record<string,string> = {
      accept: 'application/json', authorization: `Bearer ${this.token}`
    };
    if (this.cookies.size)
      headers.cookie = [...this.cookies].map(([k,v])=>`${k}=${v}`).join('; ');
    let response: Response;
    try {
      response = await this.fetcher(url, {method:'GET',headers,redirect:'error',signal:AbortSignal.timeout(9000)});
    } catch { throw new EplanetIbError('ib_network_error',503); }
    if (response.status === 401 || response.status === 403) {
      this.token=''; this.expiresAt=0; this.verified=false;
      throw new EplanetIbError('ib_session_expired',409);
    }
    if (!response.ok) throw new EplanetIbError(`ib_http_${response.status}`);
    const size = Number(response.headers.get('content-length') || 0);
    if (size > MAX_BODY) throw new EplanetIbError('ib_response_too_large');
    let text: string;
    try { text=await response.text(); }
    catch { throw new EplanetIbError('ib_unreadable_response'); }
    if (text.length>MAX_BODY) throw new EplanetIbError('ib_response_too_large');
    try { const result=valueObject(JSON.parse(text)); this.verified=true; return result; }
    catch(err){if(err instanceof EplanetIbError)throw err;throw new EplanetIbError('ib_not_json');}
  }

  links() { return this.report('/client-api/ib/links'); }
  landingPages() { return this.report('/client-api/ib/links/landing-pages'); }
  performance(from: string, to: string, currency = 'USD') {
    if (!validDate(from) || !validDate(to) || from > to ||
        Date.parse(to) - Date.parse(from) > 366 * 86400000 ||
        !/^[A-Z]{3}$/.test(currency))
      throw new EplanetIbError('ib_invalid_report_filter', 400);
    return this.report('/client-api/ib/performance-dashboard', {from,to,currency});
  }
}

export function createEplanetIbClient(env?: NodeJS.ProcessEnv, fetcher?: Fetcher) {
  return new EplanetIbClient(env, fetcher);
}
