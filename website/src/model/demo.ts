import { expenseLimits, type Currency } from './currency.ts';
import { format } from '../i18n/format.ts';
import { getCurrentLanguage, t } from '../i18n/locale.ts';
import { MILESTONES, type MilestoneItem, type TrackId } from '../content/siteContent.ts';

export interface DemoInput {
  track: TrackId;
  days: number;
  cigsPerDay: number;
  packPriceRub: number;
  weeklySpendRub: number;
  currency?: Currency;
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
  daysWord: string;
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
  cigsPerDay: { min: 0, max: 150 },
} as const;

export const DEFAULT_DEMO_INPUT: DemoInput = {
  track: 'smoke',
  days: 14,
  cigsPerDay: 20,
  packPriceRub: 250,
  weeklySpendRub: 2100,
};

export function localizedDemoInput(track: TrackId = DEFAULT_DEMO_INPUT.track): DemoInput {
  return getCurrentLanguage() === 'en'
    ? { ...DEFAULT_DEMO_INPUT, track, currency: 'USD', packPriceRub: 8, weeklySpendRub: 35 }
    : { ...DEFAULT_DEMO_INPUT, track };
}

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
  const limits = expenseLimits(input.currency ?? 'RUB', 'demo');
  return {
    track: input.track === 'drink' ? 'drink' : 'smoke',
    ...(input.currency && { currency: input.currency }),
    days: clampInteger(input.days, DEMO_LIMITS.days.min, DEMO_LIMITS.days.max),
    cigsPerDay: clampInteger(
      input.cigsPerDay,
      DEMO_LIMITS.cigsPerDay.min,
      DEMO_LIMITS.cigsPerDay.max,
    ),
    packPriceRub: clampAmount(input.packPriceRub, 0, limits.pack),
    weeklySpendRub: clampAmount(input.weeklySpendRub, 0, limits.weekly),
  };
}

export const pluralizeDays = format.daysWord;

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
  const trackSub = isSmoke ? t('demo.smokeSubtitle') : t('demo.drinkSubtitle');
  const nextLineText = nextMilestone
    ? t('demo.nextMilestone', { label: nextMilestone.label, remainingToNext, daysWord: pluralizeDays(remainingToNext) })
    : t('demo.afterYear');

  return {
    days,
    daysWord,
    trackSub,
    savedRub,
    savedFormatted: format.money(savedRub, input.currency),
    avoidedCount,
    avoidedFormatted: format.pieces(avoidedCount),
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
