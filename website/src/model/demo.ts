import { MILESTONES, type MilestoneItem, type TrackId } from '../content/siteContent.ts';

export interface DemoInput {
  track: TrackId;
  days: number;
  cigsPerDay: number;
  packPriceRub: number;
  weeklySpendRub: number;
}

export interface DemoMilestoneState {
  days: number;
  label: string;
  reached: boolean;
  isNext: boolean;
  remainingDays: number;
}

export interface DemoCalculation {
  days: number;
  daysWord: 'день' | 'дня' | 'дней';
  trackSub: string;
  savedRub: number;
  savedFormatted: string;
  avoidedCount: number;
  avoidedFormatted: string;
  nextMilestone: MilestoneItem | null;
  remainingToNext: number;
  ringRatio: number;
  ringDashOffset: number;
  ringMarkerDeg: number;
  nextLineText: string;
  milestones: DemoMilestoneState[];
  unlockedCount: number;
}

export const ORBIT_RADIUS = 96;
export const ORBIT_CIRCUMFERENCE = 2 * Math.PI * ORBIT_RADIUS;

export const DEMO_LIMITS = {
  days: { min: 0, max: 365 },
  cigsPerDay: { min: 0, max: 120 },
  packPriceRub: { min: 0, max: 10000 },
  weeklySpendRub: { min: 0, max: 200000 },
} as const;

export const DEFAULT_DEMO_INPUT: DemoInput = {
  track: 'smoke',
  days: 14,
  cigsPerDay: 20,
  packPriceRub: 250,
  weeklySpendRub: 2100,
};

export function clampInteger(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  const rounded = Math.round(value);
  return Math.min(max, Math.max(min, rounded));
}

export function clampAmount(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function normalizeDemoInput(input: DemoInput): DemoInput {
  return {
    track: input.track === 'drink' ? 'drink' : 'smoke',
    days: clampInteger(input.days, DEMO_LIMITS.days.min, DEMO_LIMITS.days.max),
    cigsPerDay: clampInteger(
      input.cigsPerDay,
      DEMO_LIMITS.cigsPerDay.min,
      DEMO_LIMITS.cigsPerDay.max,
    ),
    packPriceRub: clampAmount(
      input.packPriceRub,
      DEMO_LIMITS.packPriceRub.min,
      DEMO_LIMITS.packPriceRub.max,
    ),
    weeklySpendRub: clampAmount(
      input.weeklySpendRub,
      DEMO_LIMITS.weeklySpendRub.min,
      DEMO_LIMITS.weeklySpendRub.max,
    ),
  };
}

export function pluralizeDays(days: number): 'день' | 'дня' | 'дней' {
  const normalized = Number.isFinite(days) ? Math.floor(Math.abs(days)) : 0;
  const mod100 = normalized % 100;
  const mod10 = mod100 % 10;
  if (mod100 > 10 && mod100 < 20) return 'дней';
  if (mod10 === 1) return 'день';
  if (mod10 >= 2 && mod10 <= 4) return 'дня';
  return 'дней';
}

export function formatRubles(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `${safe.toLocaleString('ru-RU')} ₽`;
}

export function formatPieces(count: number): string {
  const safe = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
  return `${safe.toLocaleString('ru-RU')} шт.`;
}

export function calculateDemoProgress(rawInput: DemoInput): DemoCalculation {
  const input = normalizeDemoInput(rawInput);
  const { track, days, cigsPerDay, packPriceRub, weeklySpendRub } = input;
  const isSmoke = track === 'smoke';

  // Округление выполняется только при отображении, как задано в архитектуре.
  const savedRub = isSmoke
    ? (days * cigsPerDay * packPriceRub) / 20
    : (days * weeklySpendRub) / 7;
  const avoidedCount = isSmoke ? days * cigsPerDay : 0;

  const nextMilestone = MILESTONES.find((m) => m.days > days) ?? null;
  const remainingToNext = nextMilestone ? nextMilestone.days - days : 0;
  const ringRatio =
    days <= 0 ? 0 : nextMilestone ? Math.min(1, Math.max(0.04, days / nextMilestone.days)) : 1;
  const ringDashOffset = ORBIT_CIRCUMFERENCE * (1 - ringRatio);
  const ringMarkerDeg = ringRatio * 360 - 90;

  const firstUnreachedIndex = MILESTONES.findIndex((m) => days < m.days);
  const milestones: DemoMilestoneState[] = MILESTONES.map((m, index) => {
    const reached = days >= m.days;
    return {
      days: m.days,
      label: m.label,
      reached,
      isNext: index === firstUnreachedIndex,
      remainingDays: Math.max(0, m.days - days),
    };
  });

  const unlockedCount = milestones.filter((m) => m.reached).length;
  const daysWord = pluralizeDays(days);
  const trackSub = isSmoke ? 'без сигарет' : 'без алкоголя';
  const nextLineText = nextMilestone
    ? `До отметки «${nextMilestone.label}» — ${remainingToNext} ${pluralizeDays(remainingToNext)}`
    : 'Год и дальше. Это ваш путь.';

  return {
    days,
    daysWord,
    trackSub,
    savedRub,
    savedFormatted: formatRubles(savedRub),
    avoidedCount,
    avoidedFormatted: formatPieces(avoidedCount),
    nextMilestone,
    remainingToNext,
    ringRatio,
    ringDashOffset,
    ringMarkerDeg,
    nextLineText,
    milestones,
    unlockedCount,
  };
}
