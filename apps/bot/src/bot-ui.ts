/** MMTrade10X presentation primitives. Zero business logic, DB access or I/O. */
export type BotTone = 'default' | 'success' | 'warning' | 'error';
export type BotScreen = {
  title: string;
  description: string;
  tone?: BotTone;
  hint?: string;
  progress?: { current: number; total: number };
};
const toneIcon: Record<BotTone, string> = {
  default: '◈', success: '✅', warning: '⚠️', error: '⛔'
};
export function escapeBotHtml(value: string): string {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
function safeText(value: string, max: number): string {
  // Telegram's 4096-character limit is on the escaped message, not source text.
  let result = '';
  for (const char of String(value)) {
    const safe = escapeBotHtml(char);
    if (result.length + safe.length > max) break;
    result += safe;
  }
  return result;
}
export function botProgress(stage: string): { current: number; total: number } {
  const steps: Record<string, number> = {
    STARTED: 1, CHANNELS_PENDING: 1, CONSENT_PENDING: 2,
    PHONE_PENDING: 3, REGISTERED: 4, MINI_APP_PENDING: 4, COMPLETE: 4
  };
  return { current: steps[stage] || 1, total: 4 };
}
export function renderBotScreen(screen: BotScreen): string {
  const icon = toneIcon[screen.tone || 'default'];
  const blocks = [
    '✦ <b>MMTRADE 10X</b>', '',
    `${icon} <b>${safeText(screen.title, 130)}</b>`, '',
    safeText(screen.description, 3450)
  ];
  if (screen.progress) {
    const total = Math.min(8, Math.max(1, Math.floor(screen.progress.total)));
    const current = Math.min(total, Math.max(0, Math.floor(screen.progress.current)));
    blocks.push('', `پیشرفت  ${'●'.repeat(current)}${'○'.repeat(total - current)}  ${current}/${total}`);
  }
  if (screen.hint) blocks.push('', `↳ ${safeText(screen.hint, 330)}`);
  // Fixed headings + optional progress/hint stay well below the Telegram limit.
  return blocks.join('\n');
}
export function renderBotText(text: string): string {
  return renderBotScreen({ title: 'راهنمای 10X', description: text });
}
export function menuRowPlan(labels: readonly string[]): string[][] {
  const rows: string[][] = [];
  let pending: string[] = [];
  for (const label of labels) {
    if (!label.trim()) continue;
    const wide = Array.from(label).length > 25;
    if (wide) {
      if (pending.length) rows.push(pending);
      pending = [];
      rows.push([label]);
    } else {
      pending.push(label);
      if (pending.length === 2) { rows.push(pending); pending = []; }
    }
  }
  if (pending.length) rows.push(pending);
  return rows;
}
