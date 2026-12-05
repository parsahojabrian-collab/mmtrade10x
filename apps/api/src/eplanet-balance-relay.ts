/** Read-only, super-admin-scoped broker sub-client verification via the deployed relay. */
import { readFileSync, statSync } from 'node:fs';
import { createHmac } from 'node:crypto';

const PARTNER_CONFIG = '/root/.config/mmtrade/eplanet-partner.json';
const RELAY_CONFIG = '/root/.config/mmtrade/eplanet-relay.json';
const PATH = '/api/partner/check-balance-partner';

type PartnerConfig = { partnerId: number; apiKey: string; secret: string };
type RelayConfig = { url: string; token: string };

export class EplanetVerifyError extends Error {
  readonly code: string;
  constructor(code: string) { super(code); this.code=code; this.name='EplanetVerifyError'; }
}

function secureJson(path: string): unknown {
  let status;
  try { status = statSync(path); }
  catch { throw new EplanetVerifyError('EPLANET_CONFIG_MISSING'); }
  if (!status.isFile() || (status.mode & 0o077) !== 0) throw new EplanetVerifyError('EPLANET_CONFIG_UNSAFE_PERMISSIONS');
  try { return JSON.parse(readFileSync(path, 'utf8')); }
  catch { throw new EplanetVerifyError('EPLANET_CONFIG_INVALID'); }
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function validateConfig(partnerRaw: unknown, relayRaw: unknown): {partner: PartnerConfig; relay: RelayConfig} {
  if (!isRecord(partnerRaw) || !Number.isSafeInteger(partnerRaw.partnerId) || Number(partnerRaw.partnerId) <= 0 ||
      typeof partnerRaw.apiKey !== 'string' || !partnerRaw.apiKey.trim() ||
      typeof partnerRaw.secret !== 'string' || !partnerRaw.secret.trim()) throw new EplanetVerifyError('EPLANET_PARTNER_CONFIG_INVALID');
  if (!isRecord(relayRaw) || typeof relayRaw.url !== 'string' ||
      typeof relayRaw.token !== 'string' || relayRaw.token.length < 32) throw new EplanetVerifyError('EPLANET_RELAY_CONFIG_INVALID');
  let url: URL;
  try { url = new URL(relayRaw.url); }
  catch { throw new EplanetVerifyError('EPLANET_RELAY_CONFIG_INVALID'); }
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.workers.dev') ||
      url.hostname === 'workers.dev' || url.port || url.username || url.password ||
      url.search || url.hash || !['', '/'].includes(url.pathname)) throw new EplanetVerifyError('EPLANET_RELAY_URL_INVALID');
  return {partner:{partnerId:partnerRaw.partnerId as number,apiKey:partnerRaw.apiKey,secret:partnerRaw.secret},
          relay:{url:relayRaw.url.replace(/\/$/,''),token:relayRaw.token}};
}

export function eplanetPartnerSignature(body: {email:string;partnerId:number}, timestamp: string, secret:string):string {
  // Exact broker canonical JSON: top-level key order body,method,timestamp,url.
  const payload = JSON.stringify({body,method:'POST',timestamp,url:PATH});
  return createHmac('sha256',secret).update(payload,'utf8').digest('hex');
}

export async function eplanetVerifyOwnership(email: string, options: {
  partner?:unknown;relay?:unknown; now?:()=>number; transport?:typeof fetch
} = {}):Promise<{httpStatus:number;verified:boolean;brokerSuccess:boolean}> {
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new EplanetVerifyError('EPLANET_EMAIL_INVALID');
  const {partner,relay}=validateConfig(options.partner ?? secureJson(PARTNER_CONFIG), options.relay ?? secureJson(RELAY_CONFIG));
  if(partner.partnerId!==574882)throw new EplanetVerifyError('EPLANET_PARTNER_REJECTED');
  const body={email,partnerId:partner.partnerId,balance:200};
  const timestamp=String((options.now ?? Date.now)());
  if(!/^\d{13}$/.test(timestamp)) throw new EplanetVerifyError('EPLANET_CLOCK_INVALID');
  const signature=eplanetPartnerSignature(body,timestamp,partner.secret);
  let response: Response;
  try {
    response=await (options.transport ?? fetch)(relay.url+PATH,{
      method:'POST', redirect:'error', signal:AbortSignal.timeout(6500),
      headers:{'content-type':'application/json', accept:'application/json',
        authorization:'Bearer '+relay.token,
        'x-api-key':partner.apiKey,'x-timestamp':timestamp,'x-signature':signature},
      body:JSON.stringify(body)
    });
  } catch { throw new EplanetVerifyError('EPLANET_RELAY_UNREACHABLE'); }
  if (response.status !== 200) {
    if (response.status === 401) throw new EplanetVerifyError('EPLANET_AUTH_REJECTED');
    if (response.status === 403) throw new EplanetVerifyError('EPLANET_PARTNER_REJECTED');
    throw new EplanetVerifyError('EPLANET_UPSTREAM_HTTP_'+response.status);
  }
  let raw: string;
  try { raw=await response.text(); } catch { throw new EplanetVerifyError('EPLANET_RESPONSE_UNREADABLE'); }
  if(raw.length>100000) throw new EplanetVerifyError('EPLANET_RESPONSE_TOO_LARGE');
  let data: unknown;
  try {data=JSON.parse(raw)} catch {throw new EplanetVerifyError('EPLANET_RESPONSE_INVALID_JSON')}
  if(!isRecord(data)||typeof data.success!=='boolean') throw new EplanetVerifyError('EPLANET_RESPONSE_INVALID_SHAPE');
  // The broker may send business failures as HTTP 200; false is not proof of a wrong email.
  return {httpStatus:response.status,verified:data.success===true,brokerSuccess:data.success};
}
