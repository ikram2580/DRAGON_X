export type SignalPrediction = 'BIG' | 'SMALL';

export interface SignalResult {
  hashCode: string;
  periodSuffix: number;
  pred: SignalPrediction;
  singleNum: number;
}

const B_POOL = Object.freeze([5, 6, 7, 8, 9] as const);
const S_POOL = Object.freeze([0, 1, 2, 3, 4] as const);

export function getPeriodAndResult(date: Date = new Date()): SignalResult {
  const utcHours = date.getUTCHours();
  const utcMinutes = date.getUTCMinutes() + 1;
  const totalMinutes = utcHours * 60 + utcMinutes;
  const periodSuffix = 10000 + totalMinutes;
  const hashCode = String(periodSuffix).padStart(6, '0');
  const seed = periodSuffix * 9301 + 49297;
  const rnd = (seed % 233280) / 233280;
  const pred: SignalPrediction = rnd < 0.5 ? 'BIG' : 'SMALL';
  const pool = pred === 'BIG' ? B_POOL : S_POOL;
  const singleNum = pool[(periodSuffix * 13) % pool.length];
  return { hashCode, periodSuffix, pred, singleNum };
}

export function formatFullPeriod(hashCode: string, date: Date = new Date()): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}100${hashCode}`;
}

export function getDigitBallSrc(digit: number): string {
  const clamped = Math.max(0, Math.min(9, Math.floor(digit)));
  return `${import.meta.env.BASE_URL}assets/nexo/ball_${clamped}.svg`;
}

export const SITE_BACKGROUND_URL = 'https://neoxclub12.com/register?inviteCode=YJBB5BN';
export const SITE_BACKGROUND_ORIGIN = 'https://neoxclub12.com';
export const SAFE_IFRAME_SANDBOX =
  'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox';
export const REQUIRE_DEPOSIT_LOCK = true;
export const MIN_DEPOSIT_BALANCE = 300;
export const TELEGRAM_HANDLE = '@PAPA_X_20';
export const TELEGRAM_URL = 'https://t.me/PAPA_X_20';

export function isSafeTrustedSiteUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && parsed.origin === SITE_BACKGROUND_ORIGIN;
  } catch {
    return false;
  }
}

export function isSafeTelegramUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' && parsed.hostname === 't.me';
  } catch {
    return false;
  }
}
