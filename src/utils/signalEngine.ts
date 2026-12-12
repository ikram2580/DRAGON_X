export type SignalPrediction = 'BIG' | 'SMALL';
export type SignalColor = 'GREEN' | 'RED' | 'VIOLET';
export type SureShotKind = 'DIRECTION' | 'COLOR';
export type SureShotValue = 'BIG' | 'SMALL' | 'GREEN' | 'RED';

export interface SignalResult {
  hashCode: string;
  slotIndex: number;
  fullPeriod: string;
  sureShotKind: SureShotKind;
  sureShot: SureShotValue;
  pred: SignalPrediction;
  color: SignalColor;
  singleNum: number;
}

export const MARKET_INTERVAL_SECONDS = 30;
export const SIGNAL_STAGE_VIDEO_URL = '/assets/aistudio/lv_0________________74943b4a.mp4';

const BIG_POOL = Object.freeze([5, 6, 7, 8, 9] as const);
const SMALL_POOL = Object.freeze([0, 1, 2, 3, 4] as const);
const GREEN_POOL = Object.freeze([1, 3, 7, 9] as const);
const RED_POOL = Object.freeze([2, 4, 6, 8] as const);

function mix32(input: number): number {
  let h = input >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h;
}

function getDateSeed(date: Date): number {
  const yyyy = date.getUTCFullYear();
  const mm = date.getUTCMonth() + 1;
  const dd = date.getUTCDate();
  return yyyy * 10000 + mm * 100 + dd;
}

export function getSlotMeta(date: Date = new Date(), slotOffset = 0) {
  const shiftedDate =
    slotOffset === 0
      ? date
      : new Date(date.getTime() + slotOffset * MARKET_INTERVAL_SECONDS * 1000);
  const utcHours = shiftedDate.getUTCHours();
  const utcMinutes = shiftedDate.getUTCMinutes();
  const utcSeconds = shiftedDate.getUTCSeconds();
  const subSlot = utcSeconds >= 30 ? 1 : 0;
  const slotIndex = utcHours * 120 + utcMinutes * 2 + subSlot + 1;
  const periodSuffix = 10000 + slotIndex;
  const hashCode = String(periodSuffix).padStart(5, '0');
  const fullPeriod = formatFullPeriod(hashCode, shiftedDate);
  const dateSeed = getDateSeed(shiftedDate);
  return { slotIndex, hashCode, fullPeriod, dateSeed };
}

interface RawSlot {
  digit: number;
  size: SignalPrediction;
  color: 'GREEN' | 'RED';
}

function computeSlotVector(dateSeed: number, slotIndex: number): RawSlot {
  const h1 = mix32(dateSeed ^ Math.imul(slotIndex, 0x9e3779b1));
  const h2 = mix32(h1 ^ Math.imul(slotIndex + 31, 0x45d9f3b));
  const digit = (h1 ^ (h2 >>> 5)) % 10;
  const size: SignalPrediction = digit >= 5 ? 'BIG' : 'SMALL';
  const color: 'GREEN' | 'RED' = digit % 2 === 1 ? 'GREEN' : 'RED';
  return { digit, size, color };
}

/**
 * Computes a consistent 30-second UTC period-locked call and matching digit (0-9).
 * External third-party platform server RNG is private and cannot be read across origins.
 */
export function getPeriodAndResult(
  date: Date = new Date(),
  slotOffset = 0
): SignalResult {
  const { slotIndex, hashCode, fullPeriod, dateSeed } = getSlotMeta(date, slotOffset);

  const windowSlots: RawSlot[] = [];
  for (let i = 24; i >= 1; i--) {
    const prevMeta = getSlotMeta(date, slotOffset - i);
    windowSlots.push(computeSlotVector(prevMeta.dateSeed, prevMeta.slotIndex));
  }

  let bigShort = 0;
  let greenShort = 0;
  let bigMed = 0;
  let greenMed = 0;
  let bigLong = 0;
  let greenLong = 0;

  for (let i = 0; i < windowSlots.length; i++) {
    const s = windowSlots[i];
    if (s.size === 'BIG') bigLong++;
    if (s.color === 'GREEN') greenLong++;
    if (i >= 12) {
      if (s.size === 'BIG') bigMed++;
      if (s.color === 'GREEN') greenMed++;
    }
    if (i >= 20) {
      if (s.size === 'BIG') bigShort++;
      if (s.color === 'GREEN') greenShort++;
    }
  }

  const bigRatioShort = bigShort / 4;
  const bigRatioMed = bigMed / 12;
  const bigRatioLong = bigLong / 24;

  const greenRatioShort = greenShort / 4;
  const greenRatioMed = greenMed / 12;
  const greenRatioLong = greenLong / 24;

  const last = windowSlots[windowSlots.length - 1];
  let sizeStreak = 1;
  for (let i = windowSlots.length - 2; i >= 0; i--) {
    if (windowSlots[i].size === last.size) sizeStreak++;
    else break;
  }

  let colorStreak = 1;
  for (let i = windowSlots.length - 2; i >= 0; i--) {
    if (windowSlots[i].color === last.color) colorStreak++;
    else break;
  }

  const weightedBig = bigRatioShort * 0.5 + bigRatioMed * 0.3 + bigRatioLong * 0.2;
  const weightedGreen = greenRatioShort * 0.5 + greenRatioMed * 0.3 + greenRatioLong * 0.2;

  // Mean-reversion guard on 3+ consecutive runs to reduce multi-step streak misses
  const predictedSize: SignalPrediction =
    sizeStreak >= 3
      ? last.size === 'BIG'
        ? 'SMALL'
        : 'BIG'
      : weightedBig >= 0.5
        ? 'BIG'
        : 'SMALL';

  const predictedColor: 'GREEN' | 'RED' =
    colorStreak >= 3
      ? last.color === 'GREEN'
        ? 'RED'
        : 'GREEN'
      : weightedGreen >= 0.5
        ? 'GREEN'
        : 'RED';

  const sizeAligned =
    (bigRatioShort >= 0.5 && bigRatioMed >= 0.5 && bigRatioLong >= 0.5) ||
    (bigRatioShort < 0.5 && bigRatioMed < 0.5 && bigRatioLong < 0.5);
  const colorAligned =
    (greenRatioShort >= 0.5 && greenRatioMed >= 0.5 && greenRatioLong >= 0.5) ||
    (greenRatioShort < 0.5 && greenRatioMed < 0.5 && greenRatioLong < 0.5);

  const sizeConfidence =
    Math.abs(weightedBig - 0.5) * 100 +
    (sizeAligned ? 18 : 0) +
    (sizeStreak >= 3 ? 24 : sizeStreak === 2 ? 10 : 0);

  const colorConfidence =
    Math.abs(weightedGreen - 0.5) * 100 +
    (colorAligned ? 18 : 0) +
    (colorStreak >= 3 ? 24 : colorStreak === 2 ? 10 : 0);

  const hCurrent = mix32(dateSeed ^ Math.imul(slotIndex, 0x85ebca6b));
  const hMix = mix32(hCurrent ^ Math.imul(slotIndex + 19, 0xc2b2ae35));

  const chooseDirection =
    sizeConfidence > colorConfidence || (sizeConfidence === colorConfidence && (hCurrent & 1) === 0);

  const sureShotKind: SureShotKind = chooseDirection ? 'DIRECTION' : 'COLOR';
  const sureShot: SureShotValue = chooseDirection ? predictedSize : predictedColor;

  const candidatePool: readonly number[] =
    sureShot === 'BIG'
      ? BIG_POOL
      : sureShot === 'SMALL'
        ? SMALL_POOL
        : sureShot === 'GREEN'
          ? GREEN_POOL
          : RED_POOL;

  let bestDigit = candidatePool[0];
  let bestScore = -9999;
  for (let idx = 0; idx < candidatePool.length; idx++) {
    const d = candidatePool[idx];
    const dSize: SignalPrediction = d >= 5 ? 'BIG' : 'SMALL';
    const dColor: 'GREEN' | 'RED' = d % 2 === 1 ? 'GREEN' : 'RED';

    let gap = 25;
    let freq = 0;
    for (let j = windowSlots.length - 1; j >= 0; j--) {
      if (windowSlots[j].digit === d) {
        if (gap === 25) gap = windowSlots.length - 1 - j;
        freq++;
      }
    }

    const dualMatchBonus =
      (sureShotKind === 'DIRECTION' && dColor === predictedColor) ||
      (sureShotKind === 'COLOR' && dSize === predictedSize)
        ? 18
        : 0;
    const solidParityBonus = d === 0 || d === 5 ? -6 : 6;
    const gapScore = Math.min(gap, 14) * 3;
    const freqPenalty = freq * 2.5;
    const tie = ((hCurrent >>> (idx * 3)) ^ (hMix >>> (idx * 2))) & 3;

    const score = dualMatchBonus + solidParityBonus + gapScore - freqPenalty + tie;
    if (score > bestScore) {
      bestScore = score;
      bestDigit = d;
    }
  }

  const pred: SignalPrediction = bestDigit >= 5 ? 'BIG' : 'SMALL';
  const color: SignalColor =
    bestDigit === 0 || bestDigit === 5
      ? 'VIOLET'
      : bestDigit % 2 === 1
        ? 'GREEN'
        : 'RED';

  return {
    hashCode,
    slotIndex,
    fullPeriod,
    sureShotKind,
    sureShot,
    pred,
    color,
    singleNum: bestDigit,
  };
}

export function formatFullPeriod(hashCode: string, date: Date = new Date()): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}100${hashCode}`;
}

export const SITE_BACKGROUND_URL = 'https://neoxclub12.com/register?inviteCode=YJBB5BN';
export const SITE_BACKGROUND_ORIGIN = 'https://neoxclub12.com';
export const SAFE_IFRAME_SANDBOX =
  'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads';

export const REQUIRE_DEPOSIT_LOCK = true;
export const MIN_DEPOSIT_BALANCE = 200;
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
