import 'dotenv/config';
import { Bot, InlineKeyboard, Keyboard } from 'grammy';
import { PrismaClient } from '@prisma/client';
import { canonicalPhone, phoneVariants } from '../../../packages/shared/src/phone.js';
import { botProgress, renderBotScreen, renderBotText, type BotScreen } from './bot-ui.js';

type RegistrationStage = 'STARTED' | 'CHANNELS_PENDING' | 'CONSENT_PENDING' | 'PHONE_PENDING' | 'REGISTERED' | 'MINI_APP_PENDING' | 'COMPLETE';
const RegistrationStage = { STARTED: 'STARTED', CHANNELS_PENDING: 'CHANNELS_PENDING', CONSENT_PENDING: 'CONSENT_PENDING', PHONE_PENDING: 'PHONE_PENDING', REGISTERED: 'REGISTERED', MINI_APP_PENDING: 'MINI_APP_PENDING', COMPLETE: 'COMPLETE' } as const;
const RegistrationStatus = { STARTED: 'STARTED', PHONE_PENDING: 'PHONE_PENDING', REGISTERED: 'REGISTERED', COMPLETE: 'COMPLETE' } as const;

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) { console.error('TELEGRAM_BOT_TOKEN is missing. Copy .env.example to .env and configure it.'); process.exit(1); }
// Use the official Telegram Bot API endpoint. No third-party relay is configured.
const apiRoot = process.env.TELEGRAM_API_ROOT?.trim();
const bot = new Bot(token, apiRoot ? { client: { apiRoot } } : undefined);
const prisma = new PrismaClient();
// R2 presentation-only bridge. Preserve all original Telegram reply_markup payloads.
async function uiReply(ctx: any, message: string, extra?: Record<string, any>) {
  return ctx.reply(renderBotText(String(message)), { ...(extra || {}), parse_mode: 'HTML' });
}
async function uiScreen(ctx: any, screen: BotScreen, extra?: Record<string, any>) {
  return ctx.reply(renderBotScreen(screen), { ...(extra || {}), parse_mode: 'HTML' });
}

// TENX_DYNAMIC_BOT_MENU_V1
// TENX_BUILTIN_BUTTONS_V1
type BuiltInButton = {
  id: string;
  label: string;
  enabled: boolean;
  order: number;
};
type BotMenuBlock = {
  type: 'text' | 'image' | 'video' | 'link' | 'separator';
  text?: string;
  url?: string;
  caption?: string;
};

type DynamicBotConfig = {
  enabled: boolean;
  welcomeMessage: string;
  miniAppCard: {
    enabled: boolean;
    message: string;
    buttonLabel: string;
    style: 'default' | 'primary' | 'success' | 'danger';
  };
  challengeLessonId?: string;
  autoReplies: { keyword: string; response: string; enabled: boolean }[];
  customMenu: {
    label: string;
    response: string;
    enabled: boolean;
    action?: 'reply' | 'url' | 'web_app' | 'academy_lesson';
    url?: string;
    lessonId?: string;
    blocks?: BotMenuBlock[];
  }[];
  builtInButtons: BuiltInButton[];
  botMessages: Record<string, string>;
};

const DEFAULT_BUILTIN_BUTTONS: BuiltInButton[] = [
  { id: 'registration_status', label: '📝 وضعیت ثبت‌نام', enabled: true, order: 1 },
  { id: 'academy', label: '🎓 آکادمی', enabled: true, order: 2 },
  { id: 'challenge', label: '🏆 چالش 10X', enabled: true, order: 3 },
  { id: 'support', label: '💬 پشتیبانی', enabled: true, order: 4 },
  { id: 'miniapp', label: '🚀 ورود به 10X Mini App', enabled: true, order: 5 },
  { id: 'membership_check', label: '🔄 بررسی مجدد عضویت', enabled: true, order: 6 },
  { id: 'consent_yes', label: '✅ موافقم و ادامه می‌دهم', enabled: true, order: 7 },
  { id: 'consent_no', label: '❌ فعلاً ادامه نمی‌دهم', enabled: true, order: 8 },
  { id: 'share_phone', label: '📱 اشتراک‌گذاری شماره تلفن', enabled: true, order: 9 }
];

let BUILTIN_BUTTON_CACHE: BuiltInButton[] = DEFAULT_BUILTIN_BUTTONS;

function builtinLabel(id: string): string {
  return BUILTIN_BUTTON_CACHE.find(x => x.id === id)?.label
    || DEFAULT_BUILTIN_BUTTONS.find(x => x.id === id)!.label;
}
function hearsBuiltin(id: string, handler: (ctx: any) => Promise<unknown>) {
  bot.on('message:text', async (ctx, next) => {
    await getBotSettings().catch(() => undefined);
    if (ctx.message.text.trim() === builtinLabel(id)) return handler(ctx);
    return next();
  });
}
type BotSettings = {
  channelIds: string[];
  channelLinks: string[];
  allowNoChannels: boolean;
  miniAppUrl: string;
  academyPath: string;
  dynamicConfig: DynamicBotConfig;
};
const DEFAULT_DYNAMIC_CONFIG: DynamicBotConfig = {
  enabled: true,
  welcomeMessage: 'به 10X خوش آمدی، {name}!',
  miniAppCard: {
    enabled: true,
    message: '✨ به دنیای 10X خوش آمدی\nبرای ورود به فضای اختصاصی، دکمه زیر را لمس کن:',
    buttonLabel: '🚀 ورود به 10X Mini App',
    style: 'default'
  },
  autoReplies: [],
  customMenu: [],
  builtInButtons: DEFAULT_BUILTIN_BUTTONS,
  botMessages: {}
};
let SETTINGS_CACHE: { at: number; value: BotSettings } | null = null;
async function getBotSettings(): Promise<BotSettings> {
  if (SETTINGS_CACHE && Date.now() - SETTINGS_CACHE.at < 10_000) return SETTINGS_CACHE.value;
  const value = await loadBotSettings();
  SETTINGS_CACHE = { at: Date.now(), value };
  return value;
}
async function loadBotSettings(): Promise<BotSettings> {
  const rows = await prisma.systemSetting.findMany({ where: { key: { in: ['REQUIRED_CHANNELS', 'REQUIRED_CHANNEL_LINKS', 'ALLOW_NO_REQUIRED_CHANNELS', 'MINI_APP_URL', 'BOT_CONTROL_CONFIG', 'PAGE_PATH_academy'] } } });
  const saved = Object.fromEntries(rows.map(row => [row.key, row.value])) as Record<string, unknown>;
  const channels = String(saved.REQUIRED_CHANNELS ?? process.env.REQUIRED_CHANNELS ?? '');
  const links = String(saved.REQUIRED_CHANNEL_LINKS ?? process.env.REQUIRED_CHANNEL_LINKS ?? '');
  return {
    channelIds: channels.split(',').map(x => x.trim()).filter(Boolean),
    channelLinks: links.split(';').map(x => x.trim()),
    allowNoChannels: saved.ALLOW_NO_REQUIRED_CHANNELS === undefined ? process.env.ALLOW_NO_REQUIRED_CHANNELS === 'true' : saved.ALLOW_NO_REQUIRED_CHANNELS === true,
    miniAppUrl: String(saved.MINI_APP_URL ?? process.env.MINI_APP_URL ?? ''),
    academyPath: String(saved.PAGE_PATH_academy ?? '/academy'),
    dynamicConfig: (() => {
      const raw = saved.BOT_CONTROL_CONFIG;
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return DEFAULT_DYNAMIC_CONFIG;
      const v = raw as Record<string, unknown>;
      const list = (value: unknown) => Array.isArray(value)
        ? value.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x))
            .slice(0, 50).map(x => ({
              keyword: typeof x.keyword === 'string' ? x.keyword.slice(0, 100) : '',
              label: typeof x.label === 'string' ? x.label.slice(0, 60) : '',
              response: typeof x.response === 'string' ? x.response.slice(0, 2000) : '',
              enabled: x.enabled !== false,
              action: ['reply', 'url', 'web_app', 'academy_lesson'].includes(String(x.action))
                ? x.action as 'reply' | 'url' | 'web_app' | 'academy_lesson' : 'reply',
              url: typeof x.url === 'string' ? x.url.slice(0, 1000) : '',
              lessonId: typeof x.lessonId === 'string' ? x.lessonId.slice(0, 128) : '',
              blocks: Array.isArray(x.blocks) ? x.blocks.slice(0, 20).filter((b): b is Record<string, unknown> =>
                !!b && typeof b === 'object' && !Array.isArray(b)
              ).map(b => ({
                type: ['text', 'image', 'video', 'link', 'separator'].includes(String(b.type))
                  ? b.type as BotMenuBlock['type'] : 'text',
                text: typeof b.text === 'string' ? b.text.slice(0, 2000) : '',
                url: typeof b.url === 'string' ? b.url.slice(0, 1000) : '',
                caption: typeof b.caption === 'string' ? b.caption.slice(0, 500) : ''
              })) : []
            }))
        : [];
      return {
        enabled: v.enabled !== false,
        welcomeMessage: typeof v.welcomeMessage === 'string' && v.welcomeMessage.trim()
          ? v.welcomeMessage.slice(0, 2000) : DEFAULT_DYNAMIC_CONFIG.welcomeMessage,
        miniAppCard: (() => {
          const rawCard = v.miniAppCard;
          const card = rawCard && typeof rawCard === 'object' && !Array.isArray(rawCard)
            ? rawCard as Record<string, unknown> : {};
          return {
            enabled: card.enabled !== false,
            message: typeof card.message === 'string' && card.message.trim()
              ? card.message.slice(0, 1000) : DEFAULT_DYNAMIC_CONFIG.miniAppCard.message,
            buttonLabel: typeof card.buttonLabel === 'string' && card.buttonLabel.trim()
              ? card.buttonLabel.slice(0, 60) : DEFAULT_DYNAMIC_CONFIG.miniAppCard.buttonLabel,
            style: (['default', 'primary', 'success', 'danger'].includes(String(card.style))
              ? String(card.style) : 'default') as DynamicBotConfig['miniAppCard']['style']
          };
        })(),
        challengeLessonId: typeof v.challengeLessonId === 'string'
          ? v.challengeLessonId.slice(0, 128) : '',
        autoReplies: list(v.autoReplies).filter(x => x.keyword) as DynamicBotConfig['autoReplies'],
        customMenu: list(v.customMenu).filter(x => x.label) as DynamicBotConfig['customMenu'],
        botMessages: (() => {
          const rawMessages = v.botMessages;
          if (!rawMessages || typeof rawMessages !== 'object' || Array.isArray(rawMessages)) return {};
          return Object.fromEntries(Object.entries(rawMessages as Record<string, unknown>)
            .filter(([key, value]) => /^[a-z0-9_]{3,48}$/.test(key) && typeof value === 'string' && value.trim().length > 0)
            .slice(0, 120)
            .map(([key, value]) => [key, String(value).slice(0, 2000)]));
        })(),
        builtInButtons: (() => {
          const allowed = new Set(DEFAULT_BUILTIN_BUTTONS.map(x => x.id));
          const savedButtons = Array.isArray(v.builtInButtons)
            ? v.builtInButtons.filter((x): x is Record<string, unknown> =>
                !!x && typeof x === 'object' && !Array.isArray(x))
            : [];
          const merged = DEFAULT_BUILTIN_BUTTONS.map(def => {
            const saved = savedButtons.find(x => x.id === def.id);
            return {
              ...def,
              label: typeof saved?.label === 'string' && saved.label.trim()
                ? saved.label.trim().slice(0, 60) : def.label,
              // Critical registration actions cannot be disabled.
              enabled: ['membership_check', 'consent_yes', 'consent_no', 'share_phone'].includes(def.id)
                ? true : saved?.enabled !== false,
              order: typeof saved?.order === 'number' ? Math.max(1, Math.min(100, saved.order)) : def.order
            };
          });
          BUILTIN_BUTTON_CACHE = merged;
          return merged;
        })()
      };
    })()
  };
}


// MMTRADE_BOT_MESSAGES_R7_BEGIN
function managedBotMessage(id: string, fallback: string, variables: Record<string, string> = {}): string {
  const saved = SETTINGS_CACHE?.value.dynamicConfig.botMessages?.[id];
  let message = typeof saved === 'string' && saved.trim() ? saved : fallback;
  for (const [key, value] of Object.entries(variables)) {
    message = message.replaceAll('{{' + key + '}}', String(value));
  }
  return message;
}
// MMTRADE_BOT_MESSAGES_R7_END

function stageLabel(stage: RegistrationStage): string {
  const labels: Record<RegistrationStage, string> = {
    STARTED: 'شروع شده', CHANNELS_PENDING: 'عضویت کانال‌ها', CONSENT_PENDING: 'رضایت‌نامه', PHONE_PENDING: 'دریافت شماره تلفن', REGISTERED: 'ثبت‌نام اولیه تکمیل شده', MINI_APP_PENDING: 'تکمیل در مینی‌اپ', COMPLETE: 'تکمیل‌شده'
  };
  return labels[stage];
}
async function upsertTelegramUser(ctx: any) {
  const settings = await getBotSettings();
  const from = ctx.from;
  const chatId = String(ctx.chat?.id ?? from.id);
  const telegramId = String(from.id);
  const existed = await prisma.user.findUnique({ where: { telegramId }, select: { id: true, profileCompletedAt: true } });
  const user = await prisma.user.upsert({
    where: { telegramId },
    create: { telegramId, username: from.username, firstName: from.first_name, lastName: from.last_name, registrationStage: settings.channelIds.length ? RegistrationStage.CHANNELS_PENDING : RegistrationStage.STARTED, registrationStatus: RegistrationStatus.STARTED, lastActivityAt: new Date() },
    update: {
      username: from.username,
      ...(existed?.profileCompletedAt ? {} : {
        firstName: from.first_name,
        lastName: from.last_name
      }),
      lastActivityAt: new Date()
    }
  });
  if (!existed) await prisma.registrationStageEvent.create({ data: { userId: user.id, stage: user.registrationStage, detail: { source: 'telegram_start' } } });
  await prisma.telegramAccount.upsert({ where: { telegramId }, create: { userId: user.id, telegramId, chatId, languageCode: from.language_code, isBot: from.is_bot }, update: { chatId, languageCode: from.language_code } });
  return user;
}
async function setStage(userId: string, stage: RegistrationStage, detail?: object) {
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { registrationStage: stage, lastActivityAt: new Date() } }),
    prisma.registrationStageEvent.create({ data: { userId, stage, detail: detail as any } })
  ]);
}
async function channelKeyboard() {
  const settings = await getBotSettings();
  const keyboard = new InlineKeyboard();
  settings.channelIds.forEach((channel, index) => {
    const link = settings.channelLinks[index] || (channel.startsWith('@') ? `https://t.me/${channel.slice(1)}` : '');
    if (link) keyboard.url(`عضویت در کانال ${index + 1}`, link).row();
    else keyboard.text(`کانال ${channel} (لینک تنظیم نشده)`, 'noop').row();
  });
  keyboard.row().text('🔄 بررسی مجدد عضویت', 'check_membership');
  return keyboard;
}
async function recordMembership(userId: string, channelId: string, isMember: boolean, errorCode?: string) {
  const last = await prisma.channelMembershipCheck.findFirst({ where: { userId, channelId }, orderBy: { checkedAt: 'desc' } });
  if (last && last.isMember === isMember && (last.errorCode ?? null) === (errorCode ?? null) && Date.now() - last.checkedAt.getTime() < 60 * 60 * 1000) return;
  await prisma.channelMembershipCheck.create({ data: { userId, channelId, isMember, ...(errorCode ? { errorCode } : {}) } });
}
async function checkMembership(ctx: any, userId: string, telegramId: number) {
  const settings = await getBotSettings();
  if (!settings.channelIds.length) return { ok: settings.allowNoChannels, missing: [], setupMissing: true };
  const missing: string[] = [];
  for (const channel of settings.channelIds) {
    try {
      const member = await ctx.api.getChatMember(channel, telegramId);
      const isMember = ['creator', 'administrator', 'member'].includes(member.status) || (member.status === 'restricted' && member.is_member === true);
      await recordMembership(userId, channel, isMember);
      if (!isMember) missing.push(channel);
    } catch (error) {
      const code = error instanceof Error ? error.name : 'UNKNOWN_ERROR';
      await recordMembership(userId, channel, false, code);
      missing.push(channel);
      console.error(`Membership check failed for configured channel ${channel}; ensure bot is an administrator.`, code);
    }
  }
  return { ok: missing.length === 0, missing, setupMissing: false };
}
async function sendConsentPrompt(ctx: any, userId: string) {
  await setStage(userId, RegistrationStage.CONSENT_PENDING);
  const keyboard = new Keyboard()
    .text('✅ موافقم و ادامه می‌دهم').row()
    .text('❌ فعلاً ادامه نمی‌دهم')
    .resized();
  await uiScreen(ctx,{title:'رضایت‌نامه ثبت‌نام',description:managedBotMessage("msg_7a1e151dbd08e", '🚀 به MMTRADE 10X خوش اومدی!\n\n🔐 اطلاعات ثبت‌نامت برای مدیریت حساب و ارائه خدمات پردازش می‌شه.\n\nشماره تلفنت فقط با تأیید خودت از طریق تلگرام دریافت می‌شه.\n\n👇 برای ادامه، رضایتت رو تأیید کن.')}, { reply_markup: keyboard });
}
async function showMainMenu(ctx: any, user: any) {
  // MMTRADE_WELCOME_FINAL
  const settings = await getBotSettings();
  const card = settings.dynamicConfig.miniAppCard;

  if (!settings.miniAppUrl || !card.enabled) {
    await uiReply(ctx, 'ورود به چالش 10X در حال حاضر در دسترس نیست.');
    return;
  }

  await uiScreen(ctx, {
    title: 'به چالش 10X خوش آمدی!',
    description: 'یک چالش، یک مسیر، یک هدف.\n\nاز اینجا می‌تونی معاملات زنده، آموزش‌های تخصصی، سیستم کپی‌ترید و مسیر پیشرفت خودت در چالش 10X رو دنبال کنی.',
    hint: ''
  }, {
    reply_markup: {
      inline_keyboard: [[{
        text: '🚀 ورود به چالش 10X',
        web_app: { url: settings.miniAppUrl },
        ...(card.style !== 'default' ? { style: card.style } : {})
      }]]
    } as any
  });
}

// === TENX_P50_BOT_ATTRIBUTION_V1_START ===
const growthBotDefaultCampaigns=[
  {code:'campaign01',active:true},{code:'blogger01',active:true},
  {code:'telegram01',active:true},{code:'instagram01',active:true},
  {code:'matin_channel',active:true},{code:'mohammadjavad_channel',active:true}
];
async function growthAttributeStart(ctx:any,userId:string){
  const raw=String(ctx.match||'').trim();
  if(!/^c_[a-z0-9_-]{3,32}$/.test(raw))return;
  const code=raw.slice(2);
  const row=await prisma.systemSetting.findUnique({where:{key:'TENX_GROWTH_CAMPAIGNS_V1'}});
  const campaigns=Array.isArray(row?.value)?row.value as any[]:growthBotDefaultCampaigns;
  if(!campaigns.some((x:any)=>x?.code===code&&x?.active!==false&&!x?.archivedAt&&(!x?.expiresAt||(Number.isFinite(Date.parse(String(x.expiresAt)))&&Date.parse(String(x.expiresAt))>Date.now()))))return; // TENX_P58_CAMPAIGN_LIFECYCLE_V1
  const current=await prisma.user.findUnique({where:{id:userId},select:{registrationSource:true,registrationStage:true,registeredAt:true,createdAt:true}});
  if(!current)return;
  // A campaign must arrive during the initial start, not months after registration.
  if(current.registeredAt || Date.now()-current.createdAt.getTime()>5*60000)return;
  // First-touch attribution: a returning user does not overwrite a prior campaign.
  if(current.registrationSource && !['telegram','unknown',''].includes(current.registrationSource))return;
  const changed=await prisma.user.updateMany({where:{id:userId,registrationSource:{in:['telegram','unknown','']},createdAt:{gte:new Date(Date.now()-5*60000)},registeredAt:null},
    data:{registrationSource:'campaign:'+code}});
  if(changed.count){
    await prisma.registrationStageEvent.create({data:{userId,stage:current.registrationStage,detail:{source:'campaign:'+code,tracking:'P50_FIRST_TOUCH'}}});
  }
}
// === TENX_P50_BOT_ATTRIBUTION_V1_END ===


bot.command('start', async ctx => {
  if (!ctx.from) return;
  if (ctx.chat?.type !== 'private') { await uiReply(ctx,managedBotMessage("msg_1db89e89dd189", 'برای ثبت‌نام و اشتراک‌گذاری امن شماره تلفن، لطفاً ربات را در گفتگوی خصوصی باز کن و /start را بزن.')); return; }  
  try {
    const user = await upsertTelegramUser(ctx);
    await growthAttributeStart(ctx,user.id).catch(e=>console.error('growth_attribution_failed',e));
    const settings = await getBotSettings();
    const defaultWelcome = `به 10X خوش آمدی، ${ctx.from.first_name || 'دوست عزیز'}!\n\n10X یک مسیر آموزشی برای یادگیری بازار رمزارز، مدیریت ریسک و تمرین مسئولانه است. هیچ سودی تضمین نمی‌شود و معامله‌گری می‌تواند به از دست رفتن سرمایه منجر شود.`;
    const welcome = settings.dynamicConfig.welcomeMessage;

    // MMTRADE_SINGLE_WELCOME_R1
    // Registered users receive only the main-menu welcome card.
    const mainMenuOnStart =
      user.registrationStatus === RegistrationStatus.REGISTERED ||
      user.registrationStatus === RegistrationStatus.COMPLETE ||
      Boolean(user.phone);

    if (!mainMenuOnStart) {
      await uiReply(ctx,
        settings.dynamicConfig.enabled && welcome
          ? welcome.replace(/\{name\}/g, ctx.from.first_name || 'دوست عزیز')
          : defaultWelcome,
        { reply_markup: { remove_keyboard: true } } as any
      );
    }

    if (user.registrationStatus === RegistrationStatus.REGISTERED || user.registrationStatus === RegistrationStatus.COMPLETE) {
      await showMainMenu(ctx, user); return;
    }
    const membership = await checkMembership(ctx, user.id, ctx.from.id);
    if (membership.setupMissing) {
      if (!settings.allowNoChannels) {
        await setStage(user.id, RegistrationStage.CHANNELS_PENDING, { reason: 'required_channels_not_configured' });
        await uiReply(ctx,managedBotMessage("msg_a4bace1819588", 'ثبت‌نام هنوز آماده ادامه نیست؛ کانال‌های الزامی در تنظیمات ربات مشخص نشده‌اند. مدیر پروژه باید REQUIRED_CHANNELS را تنظیم کند.'));
        return;
      }
    } else if (!membership.ok) {
      await setStage(user.id, RegistrationStage.CHANNELS_PENDING, { missingChannels: membership.missing });
      await uiReply(ctx,managedBotMessage("msg_a947ea34874c9", 'برای ادامه، ابتدا در کانال‌های الزامی عضو شو و سپس روی «بررسی مجدد عضویت» بزن.'), { reply_markup: await channelKeyboard() });
      return;
    }
    if (user.phone) {
      const ready = await prisma.user.update({ where: { id: user.id }, data: { registrationStatus: RegistrationStatus.REGISTERED, registrationStage: RegistrationStage.REGISTERED, registeredAt: user.registeredAt || new Date(), lastActivityAt: new Date() } });
      await setStage(user.id, RegistrationStage.REGISTERED, { phoneAlreadyProvided: true });
      await showMainMenu(ctx, ready); return;
    }
    await sendConsentPrompt(ctx, user.id);
  } catch (error) { console.error('start handler failed', error); await uiReply(ctx,managedBotMessage("msg_3d55d397e7009", 'در اجرای درخواست خطایی رخ داد. چند لحظه دیگر دوباره /start را بزن.')); }
});

bot.callbackQuery('noop', async ctx => { await ctx.answerCallbackQuery({ text: 'این لینک هنوز توسط مدیر تنظیم نشده است.' }); });
hearsBuiltin('membership_check', async (ctx: any) => {
  try {
    const user = await upsertTelegramUser(ctx);
    const settings = await getBotSettings();
    if (!ctx.from) return;
      const result = await checkMembership(ctx, user.id, ctx.from.id);
    if (result.setupMissing && !settings.allowNoChannels) {
      await uiReply(ctx,managedBotMessage("msg_0cc3bc7660439", 'کانال‌های الزامی هنوز در تنظیمات ربات تعریف نشده‌اند.'));
      return;
    }
    if (!result.ok) {
      await uiReply(ctx,managedBotMessage("membership_missing", "هنوز عضویت همه کانال‌ها تأیید نشده است. موارد نیازمند بررسی: {{missing}}", { missing: result.missing.join(', ') }), { reply_markup: await channelKeyboard() });
      return;
    }
    await sendConsentPrompt(ctx, user.id);
  } catch (error) {
    console.error('membership check failed', error);
    await uiReply(ctx,managedBotMessage("msg_7229760725352", 'بررسی عضویت انجام نشد. لطفاً بعداً تلاش کن.'));
  }
});

bot.callbackQuery('check_membership', async ctx => {
  await ctx.answerCallbackQuery();
  try {
    const user = await upsertTelegramUser(ctx);
    const settings = await getBotSettings();
    const result = await checkMembership(ctx, user.id, ctx.from.id);
    if (result.setupMissing && !settings.allowNoChannels) { await uiReply(ctx,managedBotMessage("msg_0cc3bc7660439", 'کانال‌های الزامی هنوز در تنظیمات ربات تعریف نشده‌اند.')); return; }
    if (!result.ok) { await uiReply(ctx,managedBotMessage("membership_missing", "هنوز عضویت همه کانال‌ها تأیید نشده است. موارد نیازمند بررسی: {{missing}}", { missing: result.missing.join(', ') }), { reply_markup: await channelKeyboard() }); return; }
    await sendConsentPrompt(ctx, user.id);
  } catch (error) { console.error('membership check failed', error); await uiReply(ctx,managedBotMessage("msg_7229760725352", 'بررسی عضویت انجام نشد. لطفاً بعداً تلاش کن.')); }
});

hearsBuiltin('consent_yes', async (ctx: any) => {
  await handleConsentYes(ctx);
});
hearsBuiltin('consent_no', async (ctx: any) => {
  try {
    const user = await upsertTelegramUser(ctx);
    await setStage(user.id, RegistrationStage.CONSENT_PENDING, { consentDeclined: true });
    await uiReply(ctx,managedBotMessage("msg_668ec34b8f199", 'بدون رضایت، شماره تلفن دریافت نمی‌شود. هر زمان آماده بودی با /start می‌توانی ادامه بدهی.'));
  } catch (error) { console.error('consent decline failed', error); }
});

async function handleConsentYes(ctx: any) {

  try {
    const user = await upsertTelegramUser(ctx);
    const membership = await checkMembership(ctx, user.id, ctx.from.id);
    const settings = await getBotSettings();
    if ((membership.setupMissing && !settings.allowNoChannels) || !membership.ok) {
      await setStage(user.id, RegistrationStage.CHANNELS_PENDING, { reason: 'membership_required_before_consent' });
      await uiReply(ctx,managedBotMessage("msg_7c2d83e015a7a", 'قبل از ادامه ثبت‌نام، عضویت کانال‌های الزامی باید تأیید شود.'), { reply_markup: await channelKeyboard() });
      return;
    }
    const existingConsent = await prisma.userConsent.findFirst({ where: { userId: user.id, type: 'PRIVACY_PROCESSING', channel: 'TELEGRAM', granted: true, wordingVersion: 'telegram-registration-v1' }, select: { id: true } });
    if (!existingConsent) await prisma.userConsent.create({ data: { userId: user.id, type: 'PRIVACY_PROCESSING', channel: 'TELEGRAM', granted: true, wordingVersion: 'telegram-registration-v1' } });
    await setStage(user.id, RegistrationStage.PHONE_PENDING);
    const keyboard = new Keyboard().requestContact(builtinLabel('share_phone')).resized().oneTime();
    await uiReply(ctx,managedBotMessage("msg_0cf7fd7192c42", 'برای ثبت‌نام، دکمه زیر را بزن تا شماره تلفنت را مستقیماً از طریق قابلیت رسمی تلگرام ارسال کنی. شماره تایپ‌شده یا شماره شخص دیگر پذیرفته نمی‌شود.'), { reply_markup: keyboard });
  } catch (error) { console.error('consent handling failed', error); await uiReply(ctx,managedBotMessage("msg_7dd4884825ccf", 'ثبت رضایت انجام نشد. لطفاً دوباره تلاش کن.')); }
}
bot.callbackQuery('consent_yes', async ctx => {
  await ctx.answerCallbackQuery();
  await handleConsentYes(ctx);
});
bot.callbackQuery('consent_no', async ctx => {
  await ctx.answerCallbackQuery();
  try {
    const user = await upsertTelegramUser(ctx);
    await setStage(user.id, RegistrationStage.CONSENT_PENDING, { consentDeclined: true });
    await uiReply(ctx,managedBotMessage("msg_668ec34b8f199", 'بدون رضایت، شماره تلفن دریافت نمی‌شود. هر زمان آماده بودی با /start می‌توانی ادامه بدهی.'));
  } catch (error) { console.error('consent decline failed', error); }
});

bot.on('message:contact', async ctx => {
  try {
    const contact = ctx.message.contact;
    if (!contact.user_id || contact.user_id !== ctx.from.id) { await uiReply(ctx,managedBotMessage("msg_0e909da6aa939", 'لطفاً فقط با دکمه رسمی تلگرام شماره متعلق به حساب خودت را به اشتراک بگذار.')); return; }
    const user = await upsertTelegramUser(ctx);
    const consent = await prisma.userConsent.findFirst({ where: { userId: user.id, type: 'PRIVACY_PROCESSING', granted: true }, orderBy: { createdAt: 'desc' } });
    if (!consent) { await uiReply(ctx,managedBotMessage("msg_e39379d5fe32c", 'ابتدا باید با پردازش اطلاعات موافقت کنی. دستور /start را بزن.')); return; }
    const membership = await checkMembership(ctx, user.id, ctx.from.id);
    const settings = await getBotSettings();
    if ((membership.setupMissing && !settings.allowNoChannels) || !membership.ok) { await setStage(user.id, RegistrationStage.CHANNELS_PENDING, { reason: 'membership_missing_at_contact' }); await uiReply(ctx,managedBotMessage("msg_df9a98d073745", 'برای تکمیل ثبت‌نام، عضویت کانال‌های الزامی باید تأیید شود.'), { reply_markup: await channelKeyboard() }); return; }
    if (user.phone && (user.registrationStatus === RegistrationStatus.REGISTERED || user.registrationStatus === RegistrationStatus.COMPLETE)) {
      await uiReply(ctx,managedBotMessage("msg_795b06f956b07", 'ثبت‌نام شما قبلاً انجام شده است. اطلاعات جدیدی ایجاد نشد.'));
      await showMainMenu(ctx, user);
      return;
    }
    const phone = canonicalPhone(contact.phone_number);
    if (!/^\+?[0-9]{7,15}$/.test(phone)) { await uiReply(ctx,managedBotMessage("msg_9e59af05b5a44", 'شماره تلفن معتبر به نظر نمی‌رسد. دوباره از دکمه اشتراک‌گذاری استفاده کن.')); return; }
    const updated = await prisma.$transaction(async tx => {
      const saved = await tx.user.update({ where: { id: user.id }, data: { phone, registrationStatus: RegistrationStatus.REGISTERED, registrationStage: RegistrationStage.REGISTERED, registeredAt: user.registeredAt || new Date(), lastActivityAt: new Date() } });
      await tx.registrationStageEvent.create({ data: { userId: user.id, stage: RegistrationStage.REGISTERED, detail: { phoneSharedViaTelegramContact: true } } });
      await tx.followUpJob.updateMany({ where: { userId: user.id, status: 'PENDING' }, data: { status: 'CANCELLED' } });
      // Merge a website pre-registration (same phone, no Telegram id) into this verified Telegram account.
      const webOnly = await tx.user.findMany({ where: { telegramId: null, id: { not: user.id }, phone: { in: phoneVariants(phone) } }, select: { id: true } });
      for (const web of webOnly) {
        const webFlow = await tx.eplanetUserWorkflow.findUnique({ where: { userId: web.id }, select: { id: true } });
        if (webFlow) {
          const myFlow = await tx.eplanetUserWorkflow.findUnique({ where: { userId: user.id }, select: { id: true } });
          if (myFlow) {
            await tx.auditLog.create({ data: { userId: user.id, action: 'WEB_PREREGISTRATION_MERGE_SKIPPED', entityType: 'User', entityId: web.id, metadata: { reason: 'both_accounts_have_eplanet_workflow' } } });
            continue;
          }
          await tx.eplanetUserWorkflow.update({ where: { id: webFlow.id }, data: { userId: user.id } });
        }
        const mineLessons = new Set((await tx.lessonProgress.findMany({ where: { userId: user.id }, select: { lessonId: true } })).map(x => x.lessonId));
        const webLessons = await tx.lessonProgress.findMany({ where: { userId: web.id }, select: { id: true, lessonId: true } });
        const movable = webLessons.filter(x => !mineLessons.has(x.lessonId)).map(x => x.id);
        if (movable.length) await tx.lessonProgress.updateMany({ where: { id: { in: movable } }, data: { userId: user.id } });
        await tx.academyQuizAttempt.updateMany({ where: { userId: web.id }, data: { userId: user.id } });
        await tx.userProgressEvent.updateMany({ where: { userId: web.id }, data: { userId: user.id } });
        if (!(await tx.userProgressAssignment.findUnique({ where: { userId: user.id }, select: { id: true } }))) {
          await tx.userProgressAssignment.updateMany({ where: { userId: web.id }, data: { userId: user.id } });
        }
        await tx.userConsent.updateMany({ where: { userId: web.id }, data: { userId: user.id } });
        await tx.registrationStageEvent.updateMany({ where: { userId: web.id }, data: { userId: user.id } });
        await tx.auditLog.updateMany({ where: { userId: web.id }, data: { userId: user.id } });
        await tx.supportTicket.updateMany({ where: { userId: web.id }, data: { userId: user.id } });
        await tx.user.delete({ where: { id: web.id } });
        await tx.auditLog.create({ data: { userId: user.id, action: 'WEB_PREREGISTRATION_MERGED', entityType: 'User', entityId: web.id } });
      }
      await tx.auditLog.create({ data: { userId: user.id, action: 'TELEGRAM_REGISTRATION_COMPLETED', entityType: 'User', entityId: user.id, metadata: { contactShared: true } } });
      return saved;
    });
    await uiScreen(ctx,{title:'ثبت‌نام انجام شد',tone:'success',progress:botProgress('REGISTERED'),description:managedBotMessage("msg_4ff3d9666eb66", '✅ ثبت‌نام اولیه با موفقیت ثبت شد. شماره تلفن ذخیره شد و مرحله فعلی حساب به‌روزرسانی شد.')}, { reply_markup: { remove_keyboard: true } });
    await showMainMenu(ctx, updated);
  } catch (error) { console.error('contact handling failed', error); await uiReply(ctx,managedBotMessage("msg_f3ee62bb2d725", 'ذخیره ثبت‌نام با خطا مواجه شد. لطفاً دوباره تلاش کن یا با پشتیبانی تماس بگیر.')); }
});

// MMTRADE_GLOBAL_PROMAX_R5_CALLBACKS_BEGIN
// Inline shortcuts reuse existing registration stage and support-ticket data contracts.
bot.callbackQuery('mmpro_status', async ctx => {
  await ctx.answerCallbackQuery();
  if (ctx.chat?.type !== 'private' || !ctx.from) return;
  try {
    const user=await upsertTelegramUser(ctx);
    await uiScreen(ctx,{title:'وضعیت ثبت‌نام',progress:botProgress(user.registrationStage),description:managedBotMessage("status_inline", "📝 وضعیت ثبت‌نام: {{stage}}\nآخرین فعالیت: {{time}}", { stage: stageLabel(user.registrationStage), time: user.lastActivityAt.toLocaleString('fa-IR') })});
  } catch(error) {console.error('mmpro status failed',error);await uiReply(ctx,managedBotMessage("msg_a047eb69b4310", 'نمایش وضعیت موقتاً در دسترس نیست.'));}
});
bot.callbackQuery('mmpro_support', async ctx => {
  await ctx.answerCallbackQuery();
  if (ctx.chat?.type !== 'private' || !ctx.from) return;
  try {
    const user=await upsertTelegramUser(ctx);
    const open=await prisma.supportTicket.findFirst({
      where:{userId:user.id,status:{in:['OPEN','IN_PROGRESS','WAITING_USER']}},
      orderBy:{createdAt:'desc'}
    });
    if(open){await uiReply(ctx,managedBotMessage("msg_e59d6517d2c62", '💬 گفتگوی پشتیبانی باز است. پیام خودت را همین‌جا ارسال کن؛ برای بستن گفتگو /closesupport را بزن.'));return;}
    const ticket=await prisma.supportTicket.create({data:{userId:user.id,subject:'درخواست پشتیبانی تلگرام',status:'OPEN'}});
    await prisma.supportMessage.create({data:{ticketId:ticket.id,senderType:'SYSTEM',body:'گفتگوی پشتیبانی ایجاد شد.'}});
    await uiReply(ctx,managedBotMessage("msg_61f379639cbcd", '💬 گفتگوی پشتیبانی ایجاد شد. پیامت را همین‌جا بنویس؛ برای بستن گفتگو /closesupport را بزن.'));
  }catch(error){console.error('mmpro support failed',error);await uiReply(ctx,managedBotMessage("msg_06237a51a5f65", 'اتصال به پشتیبانی موقتاً در دسترس نیست.'));}
});
// MMTRADE_GLOBAL_PROMAX_R5_CALLBACKS_END

hearsBuiltin('registration_status', async (ctx: any) => {
  try {
    const user = await upsertTelegramUser(ctx);
    await uiScreen(ctx,{title:'وضعیت ثبت‌نام',progress:botProgress(user.registrationStage),description:managedBotMessage("status_internal", "وضعیت ثبت‌نام: {{stage}}\nشناسه داخلی: {{id}}\nآخرین فعالیت: {{time}}", { stage: stageLabel(user.registrationStage), id: String(user.id), time: user.lastActivityAt.toISOString() })});
  } catch (error) { console.error('registration status failed', error); await uiReply(ctx,managedBotMessage("msg_5776946c8ae5a", 'دریافت وضعیت انجام نشد. لطفاً دوباره تلاش کن.')); }
});
hearsBuiltin('academy', async (ctx: any) => {
  const settings = await getBotSettings();
  if (!settings.miniAppUrl) { await uiReply(ctx,managedBotMessage("msg_8e8d31f43c5db", 'آکادمی داخل Mini App باز می‌شود، ولی لینک Mini App هنوز توسط مدیر تنظیم نشده است.')); return; }
  const base = settings.miniAppUrl.endsWith('/') ? settings.miniAppUrl : settings.miniAppUrl + '/';
  await uiScreen(ctx,{title:'آکادمی 10X',description:managedBotMessage("msg_727116ebc42a5", 'آکادمی 10X داخل Mini App باز می‌شود. محتوا آموزشی است و هیچ سودی تضمین نمی‌شود.')}, {
    reply_markup: new InlineKeyboard().webApp('🎓 ورود به آکادمی', new URL(settings.academyPath || '/academy', base).toString())
  });
});
hearsBuiltin('challenge', async (ctx: any) => {
    const settings = await getBotSettings();
    const lessonId = settings.dynamicConfig.challengeLessonId;
    if (!settings.miniAppUrl) {
      await uiReply(ctx,managedBotMessage("msg_8cc11f9ea1a98", 'لینک Mini App هنوز توسط مدیر تنظیم نشده است.'));
      return;
    }
    const base = settings.miniAppUrl.endsWith('/') ? settings.miniAppUrl : settings.miniAppUrl + '/';
    if (!lessonId) {
      const academyUrl = new URL(settings.academyPath || '/academy', base).toString();
      await uiScreen(ctx,{title:'چالش 10X',description:managedBotMessage("msg_0d63891a6cebc", 'برای مشاهده محتوای چالش 10X وارد آکادمی شو. فعالیت در بازارهای مالی با ریسک همراه است و هیچ سودی تضمین نمی‌شود.')}, {
        reply_markup: new InlineKeyboard().webApp('🏆 ورود به آکادمی', academyUrl)
      });
      return;
    }
    const lessonUrl = new URL('/miniapp/index.html', base);
    lessonUrl.searchParams.set('view', 'academy');
    lessonUrl.searchParams.set('lessonId', lessonId);
    await uiScreen(ctx,{title:'درس معرفی چالش 10X',description:managedBotMessage("msg_21403d52341b1", 'درس معرفی چالش 10X را مشاهده کن. این محتوا تضمین‌کننده سود نیست و فعالیت در بازارهای مالی با ریسک همراه است.')}, {
      reply_markup: new InlineKeyboard().webApp('🏆 مشاهده درس چالش', lessonUrl.toString())
    });
  });
hearsBuiltin('support', async (ctx: any) => {
  try {
    const user = await upsertTelegramUser(ctx);
    const activeStatuses = ['OPEN', 'IN_PROGRESS', 'WAITING_USER'] as const;
    const existing = await prisma.supportTicket.findFirst({
      where: { userId: user.id, status: { in: [...activeStatuses] } },
      orderBy: { createdAt: 'desc' }
    });

    if (existing) {
      await uiReply(ctx,managedBotMessage("msg_c593c00c2c732", 'یک گفتگوی پشتیبانی باز داری. پیام خودت را همین‌جا بفرست. برای بستن گفتگو از /closesupport استفاده کن.'));
      return;
    }

    const ticket = await prisma.supportTicket.create({
      data: { userId: user.id, subject: 'درخواست پشتیبانی تلگرام', status: 'OPEN' }
    });
    await prisma.supportMessage.create({
      data: { ticketId: ticket.id, senderType: 'SYSTEM', body: 'گفتگوی پشتیبانی ایجاد شد.' }
    });
    await uiScreen(ctx,{title:'پشتیبانی فعال شد',tone:'success',description:managedBotMessage("msg_2e9d16972a9a7", 'گفتگوی پشتیبانی ایجاد شد. پیام خودت را همین‌جا بفرست. برای بستن گفتگو از /closesupport استفاده کن.')});
  } catch (error) {
    console.error('support ticket create failed', error);
    await uiReply(ctx,managedBotMessage("msg_5cfd703294b73", 'ایجاد درخواست پشتیبانی انجام نشد. لطفاً دوباره تلاش کن.'));
  }
});

bot.command('closesupport', async ctx => {
  try { const user = await upsertTelegramUser(ctx); const ticket = await prisma.supportTicket.findFirst({ where: { userId: user.id, status: { in: ['OPEN','IN_PROGRESS','WAITING_USER'] } }, orderBy: { createdAt: 'desc' } }); if (!ticket) { await uiReply(ctx,managedBotMessage("msg_b6cbc635e3c85", 'گفتگوی بازی پیدا نشد.')); return; } await prisma.supportTicket.update({ where: { id: ticket.id }, data: { status: 'CLOSED' } }); await prisma.supportMessage.create({ data: { ticketId: ticket.id, senderType: 'SYSTEM', body: 'کاربر گفتگو را بست.' } }); await uiScreen(ctx,{title:'گفتگو بسته شد',tone:'success',description:managedBotMessage("msg_63ceda47a1f3c", 'گفتگوی پشتیبانی بسته شد. هر زمان لازم بود دوباره از منوی پشتیبانی اقدام کن.')}); } catch (error) { console.error('support ticket close failed', error); await uiReply(ctx,managedBotMessage("msg_953e1d42cdce9", 'بستن گفتگو انجام نشد.')); }
});

hearsBuiltin('miniapp', async (ctx: any) => {
  const settings = await getBotSettings();
  const card = settings.dynamicConfig.miniAppCard;
  if (settings.miniAppUrl && card.enabled) {
    await uiReply(ctx,card.message, {
      reply_markup: {
        inline_keyboard: [[{
          text: card.buttonLabel,
          web_app: { url: settings.miniAppUrl },
          ...(card.style !== 'default' ? { style: card.style } : {})
        }]]
      } as any
    });
  } else {
    await uiReply(ctx,managedBotMessage("msg_388ecb02503f0", 'ورود به Mini App فعلاً غیرفعال است یا لینک آن تنظیم نشده است.'));
  }
});
bot.on('message:text', async (ctx, next) => {
  const body = ctx.message.text.trim();
  if (!body || body.startsWith('/')) return next();
  try {
    const cfg = (await getBotSettings()).dynamicConfig;
    if (cfg.enabled && cfg.customMenu.some(i => i.enabled && i.label?.trim() === body)) return next();
  } catch { /* ignore */ }
  try { const user = await upsertTelegramUser(ctx); const ticket = await prisma.supportTicket.findFirst({ where: { userId: user.id, status: { in: ['OPEN','IN_PROGRESS','WAITING_USER'] } }, orderBy: { createdAt: 'desc' } }); if (!ticket) return next(); if (body.length > 3500) { await uiReply(ctx,managedBotMessage("msg_40456dac14d56", 'پیام پشتیبانی حداکثر ۳۵۰۰ نویسه است. لطفاً کوتاه‌تر ارسال کن.')); return; } await prisma.supportMessage.create({ data: { ticketId: ticket.id, senderType: 'USER', body } }); await prisma.supportTicket.update({ where: { id: ticket.id }, data: { status: 'OPEN' } }); await uiReply(ctx,managedBotMessage("msg_2767a5ad00ac8", 'پیامت در درخواست پشتیبانی ثبت شد.')); } catch (error) { console.error('support message save failed', error); await uiReply(ctx,managedBotMessage("msg_eaf264c435d9b", 'ذخیره پیام پشتیبانی انجام نشد.')); }
});
async function sendDynamicMenuItem(ctx: any, item: DynamicBotConfig['customMenu'][number], settings: BotSettings) {
  const action = item.action || 'reply';

  if (action === 'url' || action === 'web_app') {
    const target = item.url?.trim();
    if (!target || !/^https:\/\//i.test(target)) {
      await uiReply(ctx,managedBotMessage("msg_155de66d8a141", 'لینک این گزینه معتبر یا تنظیم نشده است.'));
      return;
    }
    if (action === 'web_app') {
      await uiScreen(ctx,{title:item.label||'دسترسی اختصاصی',description:managedBotMessage("msg_25724e6cd27ef", 'برای ادامه روی دکمه زیر بزن.')}, {
        reply_markup: new InlineKeyboard().webApp(item.label || 'ورود', target)
      });
    } else {
      await uiReply(ctx,target, {
        reply_markup: new InlineKeyboard().url(item.label || 'مشاهده لینک', target)
      });
    }
    return;
  }

  if (action === 'academy_lesson') {
    const lessonId = item.lessonId?.trim();
    if (!lessonId || !settings.miniAppUrl) {
      await uiReply(ctx,managedBotMessage("msg_f4096cb0b5031", 'درس آکادمی برای این گزینه تنظیم نشده است.'));
      return;
    }
    const base = settings.miniAppUrl.endsWith('/') ? settings.miniAppUrl : settings.miniAppUrl + '/';
    const target = new URL('/miniapp/index.html', base);
    target.searchParams.set('view', 'academy');
    target.searchParams.set('lessonId', lessonId);
    await uiScreen(ctx,{title:item.label||'درس آکادمی',description:managedBotMessage("msg_42abaa1130074", 'برای مشاهده درس روی دکمه زیر بزن.')}, {
      reply_markup: new InlineKeyboard().webApp('🎓 مشاهده درس', target.toString())
    });
    return;
  }

  const blocks = item.blocks || [];
  if (!blocks.length) {
    if (item.response?.trim()) await uiReply(ctx,item.response.slice(0, 2000));
    else await uiReply(ctx,managedBotMessage("msg_55300d96f9e8f", 'محتوایی برای این گزینه ثبت نشده است.'));
    return;
  }

  for (const block of blocks) {
    if (block.type === 'separator') {
      await ctx.reply(managedBotMessage("msg_0a48c075c654f", '━━━━━━━━━━━━'));
    } else if (block.type === 'text') {
      if (block.text?.trim()) await uiReply(ctx,block.text.slice(0, 2000));
    } else if (block.type === 'image' || block.type === 'video') {
      const url = block.url?.trim();
      if (!url || !/^https:\/\//i.test(url)) continue;
      if (block.type === 'image') {
        await ctx.replyWithPhoto(url, block.caption ? { caption: block.caption.slice(0, 1000) } : {});
      } else {
        await ctx.replyWithVideo(url, block.caption ? { caption: block.caption.slice(0, 1000) } : {});
      }
    } else if (block.type === 'link') {
      const url = block.url?.trim();
      if (url && /^https:\/\//i.test(url)) {
        await uiReply(ctx,block.text?.slice(0, 500) || 'لینک:', {
          reply_markup: new InlineKeyboard().url('باز کردن لینک', url)
        });
      }
    }
  }
}

// پاسخ‌های سفارشی پس از مدیریت پیام‌های پشتیبانی اجرا می‌شوند.
bot.on('message:text', async (ctx, next) => {
  const body = ctx.message.text.trim();
  if (!body || body.startsWith('/')) return next();

  try {
    const settings = await getBotSettings();
    const config = settings.dynamicConfig;

    if (!config.enabled) return next();

    const menuItem = config.customMenu.find(item =>
      item.enabled && item.label?.trim() === body
    );

    if (menuItem) {
      await sendDynamicMenuItem(ctx, menuItem, settings);
      return;
    }

    const normalized = body.toLocaleLowerCase();
    const autoReply = config.autoReplies.find(item =>
      item.enabled &&
      item.keyword?.trim() &&
      normalized.includes(item.keyword.trim().toLocaleLowerCase())
    );

    if (autoReply) {
      await uiReply(ctx,autoReply.response);
      return;
    }

    return next();
  } catch (error) {
    console.error('dynamic bot config handler failed', error);
    return next();
  }
});

bot.command('menu', async ctx => {
  try {
    const user = await upsertTelegramUser(ctx);
    await showMainMenu(ctx, user);
  } catch (error) { console.error('menu failed', error); await uiReply(ctx,managedBotMessage("msg_719cf17ddf05c", 'نمایش منو انجام نشد. لطفاً دوباره تلاش کن.')); }
});
bot.catch(error => { console.error('unhandled Telegram update error', error); });

let automationBusy = false;
const MAX_AUTO_FOLLOWUPS = 3;
async function processDueAutomations() {
  if (automationBusy) return;
  automationBusy = true;
  try {
    const now = new Date();
    // Automatically queue one registration reminder after five hours of inactivity.
    const inactiveBefore = new Date(now.getTime() - 5 * 60 * 60 * 1000);
    const inactiveUsers = await prisma.user.findMany({
      where: { registrationStatus: { in: ['STARTED', 'PHONE_PENDING'] }, lastActivityAt: { lte: inactiveBefore }, telegramAccount: { isNot: null } },
      select: { id: true }, take: 100
    });
    for (const candidate of inactiveUsers) {
      const recent = await prisma.followUpJob.findFirst({ where: { userId: candidate.id, createdAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) } }, select: { id: true } });
      if (!recent) {
        const history = await prisma.followUpJob.findMany({ where: { userId: candidate.id }, select: { lastError: true } });
        if (history.length < MAX_AUTO_FOLLOWUPS && !history.some(h => h.lastError === 'bot_blocked')) await prisma.followUpJob.create({ data: { userId: candidate.id, dueAt: now, status: 'PENDING' } });
      }
    }
    const jobs = await prisma.followUpJob.findMany({ where: { status: 'PENDING', dueAt: { lte: now } }, orderBy: { dueAt: 'asc' }, take: 20, include: { user: { include: { telegramAccount: true } } } });
    for (const job of jobs) {
      const claim = await prisma.followUpJob.updateMany({ where: { id: job.id, status: 'PENDING' }, data: { status: 'PROCESSING' } });
      if (!claim.count) continue;
      if (!job.user.telegramAccount || ['REGISTERED', 'COMPLETE'].includes(job.user.registrationStatus)) {
        await prisma.followUpJob.update({ where: { id: job.id }, data: { status: 'CANCELLED', lastError: job.user.telegramAccount ? 'registration_already_complete' : 'telegram_account_missing' } });
        continue;
      }
      try {
        await bot.api.sendMessage(job.user.telegramAccount.chatId, renderBotScreen({title:'یادآوری ثبت‌نام',tone:'warning',description:managedBotMessage("followup_reminder", 'یادآوری 10X: ثبت‌نامت هنوز کامل نشده است. برای ادامه، ربات را باز کن و /start را بزن. هیچ سودی تضمین نمی‌شود و مدیریت ریسک ضروری است.')}), {parse_mode:'HTML'});
        await prisma.followUpJob.update({ where: { id: job.id }, data: { status: 'SENT', lastError: null } });
        await prisma.auditLog.create({ data: { userId: job.userId, action: 'REGISTRATION_FOLLOWUP_SENT', entityType: 'FollowUpJob', entityId: job.id } });
      } catch (error) {
        const attempts = job.attempts + 1;
        const blocked = (error as { error_code?: number }).error_code === 403;
        const message = error instanceof Error ? error.message.slice(0, 500) : 'unknown_error';
        await prisma.followUpJob.update({ where: { id: job.id }, data: { attempts, lastError: blocked ? 'bot_blocked' : message, status: blocked || attempts >= 5 ? 'FAILED' : 'PENDING', dueAt: new Date(Date.now() + Math.min(60, 2 ** attempts) * 60_000) } });
      }
    }
    const pending = await prisma.notification.findMany({ where: { status: 'PENDING', channel: 'TELEGRAM' }, orderBy: { createdAt: 'asc' }, take: 20, include: { user: { include: { telegramAccount: true } } } });
    for (const item of pending) {
      const claim = await prisma.notification.updateMany({ where: { id: item.id, status: 'PENDING' }, data: { status: 'PROCESSING' } });
      if (!claim.count) continue;
      if (!item.user.telegramAccount) { await prisma.notification.update({ where: { id: item.id }, data: { status: 'FAILED' } }); continue; }
      try {
        const text = renderBotScreen({title:item.title?.trim() || 'اعلان جدید',description:item.body});
        await bot.api.sendMessage(item.user.telegramAccount.chatId, text, { parse_mode: 'HTML' });
        await prisma.notification.update({ where: { id: item.id }, data: { status: 'SENT', sentAt: new Date() } });
      } catch (error) {
        console.error('notification send failed', item.id, error instanceof Error ? error.message : 'unknown_error');
        await prisma.notification.update({ where: { id: item.id }, data: { status: 'FAILED' } });
      }
    }
  } catch (error) { console.error('automation worker failed', error); }
  finally { automationBusy = false; }
}

async function main() {
  await prisma.$connect();
  // A restart can interrupt a send; release anything left in PROCESSING (single bot instance).
  await prisma.followUpJob.updateMany({ where: { status: 'PROCESSING' }, data: { status: 'PENDING' } });
  await prisma.notification.updateMany({ where: { status: 'PROCESSING' }, data: { status: 'PENDING' } });
  await processDueAutomations();
  setInterval(() => { void processDueAutomations(); }, 15_000).unref();
  const mode = process.env.TELEGRAM_MODE || 'polling';
  if (mode !== 'polling') throw new Error('This build supports polling only. Keep TELEGRAM_MODE=polling until the dedicated HTTPS webhook receiver is implemented and tested.');
  await bot.start({ onStart: info => console.log(`10X Telegram bot polling as @${info.username}`) });
}
process.once('SIGINT', async () => { bot.stop(); await prisma.$disconnect(); });
process.once('SIGTERM', async () => { bot.stop(); await prisma.$disconnect(); });
main().catch(async error => { console.error('Bot startup failed:', error); await prisma.$disconnect(); process.exit(1); });
