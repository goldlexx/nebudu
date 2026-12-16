import { expenseCurrencyLabel, isCurrency, type Currency } from './currency.ts';
import { format } from '../i18n/format.ts';
import { t } from '../i18n/locale.ts';
import {
  MILESTONES,
  type MilestoneId,
  type TrackId,
} from '../content/siteContent.ts';
import { pluralizeDays } from './demo.ts';

export class PersonalValidationError extends Error {}

export type ThemePreference = 'system' | 'light' | 'dark';
export type JournalMood = 'good' | 'hard' | 'slip';

export interface JournalEntryV1 {
  mood: JournalMood;
  note: string;
}

export type AchievementsMap = Partial<Record<MilestoneId, string>>;

export interface AttemptRecord {
  id: string;
  startedAt: string;
  endedAt: string;
  daysCompleted: number;
  achievements: AchievementsMap;
}

interface ForeignExpense {
  currency: Exclude<Currency, 'RUB'>;
  hundredths: number | null;
}

export interface CounterBaseInput {
  cigsPerDay?: number | null;
  packPriceKopecks?: number | null;
  weeklySpendKopecks?: number | null;
  foreignExpense?: ForeignExpense;
}

export interface SmokeCounterV1 {
  startedAt: string | null;
  cigarettesPerDay: number | null;
  packPriceKopecks: number | null;
  foreignExpense?: ForeignExpense;
}

export interface DrinkCounterV1 {
  startedAt: string | null;
  weeklySpendKopecks: number | null;
  foreignExpense?: ForeignExpense;
}

export interface SmokeTrackStateV1 {
  counter: SmokeCounterV1;
  journal: Record<string, JournalEntryV1>;
  achievements: AchievementsMap;
  previousAttempts: AttemptRecord[];
  reasons: string[];
}

export interface DrinkTrackStateV1 {
  counter: DrinkCounterV1;
  journal: Record<string, JournalEntryV1>;
  achievements: AchievementsMap;
  previousAttempts: AttemptRecord[];
  reasons: string[];
}

export interface PersonalSettingsV1 {
  theme: ThemePreference;
  activeTrack: TrackId;
}

export interface PersonalSnapshotV1 {
  schemaVersion: 1;
  settings: PersonalSettingsV1;
  tracks: {
    smoke: SmokeTrackStateV1;
    drink: DrinkTrackStateV1;
  };
}

export interface ElapsedBreakdown {
  elapsedMs: number;
  fullDays: number;
  hours: number;
  minutes: number;
}

export interface PersonalProgressView {
  hasStarted: boolean;
  startedAt: string | null;
  elapsed: ElapsedBreakdown;
  daysWord: string;
  hasBase: boolean;
  savedRub: number | null;
  savedFormatted: string | null;
  avoidedCount: number | null;
  avoidedFormatted: string | null;
  nextMilestone: (typeof MILESTONES)[number] | null;
  remainingToNextDays: number;
  ringRatio: number;
  unlockedCount: number;
  milestones: Array<{
    id: MilestoneId;
    days: number;
    label: string;
    reached: boolean;
    isNext: boolean;
    reachedAt: string | null;
    remainingDays: number;
  }>;
}

export interface StartCorrectionPreview {
  newStartedAt: string;
  previousDays: number;
  newDays: number;
  previousUnlockedCount: number;
  newUnlockedCount: number;
  recalculatedAchievements: AchievementsMap;
}

export const SCHEMA_VERSION = 1 as const;
export const EXPORT_FORMAT = 'nebudu' as const;
export const JOURNAL_NOTE_MAX_LENGTH = 240;
export const REASON_MAX_LENGTH = 80;
export const PERSONAL_CIGARETTES_LIMITS = { min: 0, max: 150 } as const;
// JSON v1 and IndexedDB must accept the full range allowed by earlier releases.
const STORED_PACK_LIMIT = 10000;
const STORED_WEEKLY_LIMIT = 200000;
const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;
const MIN_VALID_YEAR = 1950;
const VALID_MILESTONE_IDS = new Set<string>(MILESTONES.map((m) => m.id));

export function createEmptySmokeTrack(): SmokeTrackStateV1 {
  return {
    counter: {
      startedAt: null,
      cigarettesPerDay: null,
      packPriceKopecks: null,
    },
    journal: {},
    achievements: {},
    previousAttempts: [],
    reasons: [],
  };
}

export function createEmptyDrinkTrack(): DrinkTrackStateV1 {
  return {
    counter: {
      startedAt: null,
      weeklySpendKopecks: null,
    },
    journal: {},
    achievements: {},
    previousAttempts: [],
    reasons: [],
  };
}

export function createEmptySnapshot(): PersonalSnapshotV1 {
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: {
      theme: 'system',
      activeTrack: 'smoke',
    },
    tracks: {
      smoke: createEmptySmokeTrack(),
      drink: createEmptyDrinkTrack(),
    },
  };
}

export function isValidIsoUtc(value: unknown): value is string {
  if (typeof value !== 'string' || value.length < 10) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).getUTCFullYear() >= MIN_VALID_YEAR;
}

export function parseLocalDateTimeToUtcIso(
  dateYmd: string,
  timeHm: string,
  nowMs: number,
): { ok: true; iso: string } | { ok: false; error: string } {
  if (!dateYmd.trim()) return { ok: false, error: t('personal.dateRequired') };
  if (!timeHm.trim()) return { ok: false, error: t('personal.timeRequired') };
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateYmd.trim());
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeHm.trim());
  if (!dateMatch || !timeMatch) {
    return { ok: false, error: t('personal.invalidStart') };
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  if (year < MIN_VALID_YEAR) {
    return { ok: false, error: t('personal.yearTooEarly') };
  }
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return { ok: false, error: t('personal.invalidDate') };
  }

  const localDate = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (
    localDate.getFullYear() !== year ||
    localDate.getMonth() !== month - 1 ||
    localDate.getDate() !== day ||
    localDate.getHours() !== hour ||
    localDate.getMinutes() !== minute
  ) {
    return { ok: false, error: t('personal.nonexistentDate') };
  }

  const ts = localDate.getTime();
  if (!Number.isFinite(ts) || ts > nowMs) {
    return { ok: false, error: t('personal.futureStart') };
  }

  return { ok: true, iso: localDate.toISOString() };
}

export function toLocalDateKey(date: Date): string {
  const pad2 = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function utcIsoToLocalParts(iso: string): { dateYmd: string; timeHm: string } {
  const d = new Date(iso);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  return {
    dateYmd: toLocalDateKey(d),
    timeHm: `${pad2(d.getHours())}:${pad2(d.getMinutes())}`,
  };
}

export function computeElapsed(startedAt: string | null, nowMs: number): ElapsedBreakdown {
  if (!startedAt) {
    return { elapsedMs: 0, fullDays: 0, hours: 0, minutes: 0 };
  }
  const startMs = Date.parse(startedAt);
  if (!Number.isFinite(startMs)) {
    return { elapsedMs: 0, fullDays: 0, hours: 0, minutes: 0 };
  }
  const elapsedMs = Math.max(0, nowMs - startMs);
  const fullDays = Math.floor(elapsedMs / MS_PER_DAY);
  const remAfterDays = elapsedMs % MS_PER_DAY;
  const hours = Math.floor(remAfterDays / MS_PER_HOUR);
  const minutes = Math.floor((remAfterDays % MS_PER_HOUR) / MS_PER_MINUTE);
  return { elapsedMs, fullDays, hours, minutes };
}

export function parseOptionalInt(
  raw: string,
  min: number,
  max: number,
): { ok: true; value: number | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (trimmed === '') return { ok: true, value: null };
  if (!/^\d+$/.test(trimmed)) {
    return { ok: false, error: t('personal.integerInput', { min, max }) };
  }
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < min || num > max) {
    return { ok: false, error: t('personal.range', { min, max }) };
  }
  return { ok: true, value: num };
}

export function parseOptionalRublesToKopecks(
  raw: string,
  maxRubles: number,
  currency: Currency = 'RUB',
  savedHundredths: number | null = null,
): { ok: true; value: number | null } | { ok: false; error: string } {
  const trimmed = raw.trim().replace(',', '.');
  if (trimmed === '') return { ok: true, value: null };
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return { ok: false, error: t('personal.moneyInput', { maxRubles, currency: expenseCurrencyLabel(currency) }) };
  }
  const rubles = Number(trimmed);
  const hundredths = Math.round(rubles * 100);
  if (!Number.isSafeInteger(hundredths) || (rubles > maxRubles && hundredths !== savedHundredths)) {
    return { ok: false, error: t('personal.moneyRange', { maxRubles, currency: expenseCurrencyLabel(currency) }) };
  }
  return { ok: true, value: hundredths };
}

export function kopecksToInputRubles(kopecks: number | null): string {
  if (kopecks === null) return '';
  const rubles = kopecks / 100;
  return Number.isInteger(rubles) ? String(rubles) : rubles.toFixed(2);
}



function buildRecalculatedAchievements(
  existing: AchievementsMap,
  fullDays: number,
  nowIso: string,
): AchievementsMap {
  const next: AchievementsMap = {};
  for (const milestone of MILESTONES) {
    if (fullDays >= milestone.days) {
      next[milestone.id] = existing[milestone.id] ?? nowIso;
    }
  }
  return next;
}

export function syncAchievementsForTrack<T extends SmokeTrackStateV1 | DrinkTrackStateV1>(
  trackState: T,
  nowMs: number,
): T {
  const startedAt = trackState.counter.startedAt;
  if (!startedAt) return trackState;
  const { fullDays } = computeElapsed(startedAt, nowMs);
  const nowIso = new Date(nowMs).toISOString();
  let changed = false;
  const nextAchievements: AchievementsMap = { ...trackState.achievements };

  for (const milestone of MILESTONES) {
    if (fullDays >= milestone.days && !nextAchievements[milestone.id]) {
      nextAchievements[milestone.id] = nowIso;
      changed = true;
    }
  }

  return changed ? { ...trackState, achievements: nextAchievements } : trackState;
}

export function syncAllTrackAchievements(
  snapshot: PersonalSnapshotV1,
  nowMs: number,
): PersonalSnapshotV1 {
  const nextSmoke = syncAchievementsForTrack(snapshot.tracks.smoke, nowMs);
  const nextDrink = syncAchievementsForTrack(snapshot.tracks.drink, nowMs);
  if (nextSmoke === snapshot.tracks.smoke && nextDrink === snapshot.tracks.drink) {
    return snapshot;
  }
  return {
    ...snapshot,
    tracks: {
      smoke: nextSmoke,
      drink: nextDrink,
    },
  };
}

export function getCounterExpense(counter: SmokeCounterV1 | DrinkCounterV1) {
  return counter.foreignExpense ?? {
    currency: 'RUB' as const,
    hundredths: 'packPriceKopecks' in counter ? counter.packPriceKopecks : counter.weeklySpendKopecks,
  };
}

export function computePersonalProgress(
  track: TrackId,
  trackState: SmokeTrackStateV1 | DrinkTrackStateV1,
  nowMs: number,
): PersonalProgressView {
  const startedAt = trackState.counter.startedAt;
  const hasStarted = startedAt !== null;
  const elapsed = computeElapsed(startedAt, nowMs);
  const fullDays = elapsed.fullDays;

  let hasBase = false;
  let savedRub: number | null = null;
  let avoidedCount: number | null = null;

  const { hundredths, currency } = getCounterExpense(trackState.counter);
  if (track === 'smoke') {
    const c = (trackState as SmokeTrackStateV1).counter;
    if (c.cigarettesPerDay !== null && hundredths !== null) {
      hasBase = true;
      if (hasStarted) {
        savedRub = (fullDays * c.cigarettesPerDay * hundredths) / 2000;
        avoidedCount = fullDays * c.cigarettesPerDay;
      }
    }
  } else if (hundredths !== null) {
    hasBase = true;
    if (hasStarted) {
      savedRub = (fullDays * hundredths) / 700;
    }
  }

  const isReached = (m: (typeof MILESTONES)[number]) =>
    hasStarted && (Boolean(trackState.achievements[m.id]) || fullDays >= m.days);
  const nextMilestone = hasStarted
    ? (MILESTONES.find((m) => !isReached(m)) ?? null)
    : MILESTONES[0];
  const remainingToNextDays = hasStarted
    ? nextMilestone
      ? nextMilestone.days - fullDays
      : 0
    : MILESTONES[0].days;
  const ringRatio =
    !hasStarted || fullDays <= 0
      ? 0
      : nextMilestone
        ? Math.min(1, Math.max(0.04, fullDays / nextMilestone.days))
        : 1;

  const firstUnreachedIndex = hasStarted
    ? MILESTONES.findIndex((m) => !isReached(m))
    : -1;

  const startedAtMs = startedAt ? Date.parse(startedAt) : Number.NaN;
  const milestones = MILESTONES.map((m, index) => {
    const reached = isReached(m);
    return {
      id: m.id,
      days: m.days,
      label: m.label,
      reached,
      isNext: hasStarted && index === firstUnreachedIndex,
      // Показываем момент достижения порога, даже если браузер сохранил отметку позже.
      reachedAt: reached ? new Date(startedAtMs + m.days * MS_PER_DAY).toISOString() : null,
      remainingDays: reached ? 0 : hasStarted ? Math.max(0, m.days - fullDays) : m.days,
    };
  });

  return {
    hasStarted,
    startedAt,
    elapsed,
    daysWord: pluralizeDays(fullDays),
    hasBase,
    savedRub,
    savedFormatted: savedRub !== null ? format.money(savedRub, currency) : null,
    avoidedCount,
    avoidedFormatted: avoidedCount !== null ? format.pieces(avoidedCount) : null,
    nextMilestone,
    remainingToNextDays,
    ringRatio,
    unlockedCount: milestones.filter((m) => m.reached).length,
    milestones,
  };
}

export function previewStartCorrection(
  trackState: SmokeTrackStateV1 | DrinkTrackStateV1,
  newStartedAtIso: string,
  nowMs: number,
): StartCorrectionPreview {
  const prevDays = computeElapsed(trackState.counter.startedAt, nowMs).fullDays;
  const newDays = computeElapsed(newStartedAtIso, nowMs).fullDays;
  const nowIso = new Date(nowMs).toISOString();
  const recalculatedAchievements = buildRecalculatedAchievements(
    trackState.achievements,
    newDays,
    nowIso,
  );

  return {
    newStartedAt: newStartedAtIso,
    previousDays: prevDays,
    newDays,
    previousUnlockedCount: Object.keys(trackState.achievements).length,
    newUnlockedCount: Object.keys(recalculatedAchievements).length,
    recalculatedAchievements,
  };
}

export function applyStartCorrection<T extends SmokeTrackStateV1 | DrinkTrackStateV1>(
  trackState: T,
  newStartedAtIso: string,
  nowMs: number,
): T {
  const startMs = Date.parse(newStartedAtIso);
  if (!Number.isFinite(startMs) || startMs > nowMs) {
    throw new PersonalValidationError(t('personal.futureCorrection'));
  }
  const preview = previewStartCorrection(trackState, newStartedAtIso, nowMs);
  return {
    ...trackState,
    counter: {
      ...trackState.counter,
      startedAt: newStartedAtIso,
    },
    achievements: preview.recalculatedAchievements,
  };
}

function buildArchivedAchievements(
  existing: AchievementsMap,
  daysCompleted: number,
  restartAtIso: string,
  restartMs: number,
): AchievementsMap {
  const archived: AchievementsMap = {};
  for (const milestone of MILESTONES) {
    if (daysCompleted >= milestone.days) {
      const prevUnlocked = existing[milestone.id];
      const prevMs = prevUnlocked ? Date.parse(prevUnlocked) : Number.NaN;
      archived[milestone.id] =
        prevUnlocked && Number.isFinite(prevMs) && prevMs <= restartMs
          ? prevUnlocked
          : restartAtIso;
    }
  }
  return archived;
}

export function restartTrackCounter<T extends SmokeTrackStateV1 | DrinkTrackStateV1>(
  trackState: T,
  restartAtIso: string,
  nowMs: number,
): T {
  const restartMs = Date.parse(restartAtIso);
  if (!Number.isFinite(restartMs) || restartMs > nowMs) {
    throw new PersonalValidationError(t('personal.futureRestart'));
  }

  const prevStartedAt = trackState.counter.startedAt;
  let nextPreviousAttempts = trackState.previousAttempts;

  if (prevStartedAt !== null) {
    const prevStartMs = Date.parse(prevStartedAt);
    if (Number.isFinite(prevStartMs) && restartMs < prevStartMs) {
      throw new PersonalValidationError(t('personal.restartBeforeStart'));
    }
    const completed = computeElapsed(prevStartedAt, restartMs).fullDays;
    const archived: AttemptRecord = {
      id: `${prevStartedAt}_${nowMs}_${trackState.previousAttempts.length + 1}`,
      startedAt: prevStartedAt,
      endedAt: restartAtIso,
      daysCompleted: completed,
      achievements: buildArchivedAchievements(
        trackState.achievements,
        completed,
        restartAtIso,
        restartMs,
      ),
    };
    nextPreviousAttempts = [archived, ...trackState.previousAttempts];
  }

  const restarted: T = {
    ...trackState,
    counter: {
      ...trackState.counter,
      startedAt: restartAtIso,
    },
    achievements: {},
    previousAttempts: nextPreviousAttempts,
  };

  return syncAchievementsForTrack(restarted, nowMs);
}

export type SnapshotValidationResult =
  | { ok: true; snapshot: PersonalSnapshotV1 }
  | { ok: false; reason: 'corrupt' | 'unknown_version' };

function validateAchievements(raw: unknown): AchievementsMap | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out: AchievementsMap = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!VALID_MILESTONE_IDS.has(k) || !isValidIsoUtc(v)) return null;
    out[k as MilestoneId] = v;
  }
  return out;
}

function validateAttempts(raw: unknown): AttemptRecord[] | null {
  if (!Array.isArray(raw)) return null;
  const out: AttemptRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const rec = item as Record<string, unknown>;
    if (
      typeof rec.id !== 'string' ||
      !isValidIsoUtc(rec.startedAt) ||
      !isValidIsoUtc(rec.endedAt) ||
      typeof rec.daysCompleted !== 'number' ||
      !Number.isInteger(rec.daysCompleted) ||
      rec.daysCompleted < 0
    ) {
      return null;
    }
    const ach = validateAchievements(rec.achievements);
    if (!ach) return null;
    out.push({
      id: rec.id,
      startedAt: rec.startedAt,
      endedAt: rec.endedAt,
      daysCompleted: rec.daysCompleted,
      achievements: ach,
    });
  }
  return out;
}

function validateJournal(raw: unknown): Record<string, JournalEntryV1> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out: Record<string, JournalEntryV1> = {};
  for (const [dateKey, entry] of Object.entries(raw)) {
    if (!isValidLocalDateKey(dateKey)) return null;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
    const e = entry as Record<string, unknown>;
    if (e.mood !== 'good' && e.mood !== 'hard' && e.mood !== 'slip') return null;
    if (typeof e.note !== 'string' || e.note.length > JOURNAL_NOTE_MAX_LENGTH) return null;
    out[dateKey] = { mood: e.mood, note: e.note };
  }
  return out;
}

function validateReasons(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string' || item.length > 80) return null;
    out.push(item);
  }
  return out;
}

function validateNullableBoundInt(value: unknown, min: number, max: number): number | null | undefined {
  if (value === null) return null;
  if (typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max) {
    return value;
  }
  return undefined;
}

function validateForeignExpense(value: unknown, limit: number): ForeignExpense | null | undefined {
  if (value === undefined) return null;
  if (!value || typeof value !== 'object') return undefined;
  const { currency, hundredths } = value as Record<string, unknown>;
  const amount = validateNullableBoundInt(hundredths, 0, limit * 100);
  if (!isCurrency(currency) || currency === 'RUB' || amount === undefined) return undefined;
  return { currency, hundredths: amount };
}

export function validateSnapshot(raw: unknown): SnapshotValidationResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, reason: 'corrupt' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== SCHEMA_VERSION) {
    return {
      ok: false,
      reason: typeof obj.schemaVersion === 'number' ? 'unknown_version' : 'corrupt',
    };
  }

  const settings = obj.settings as Record<string, unknown> | undefined;
  const tracks = obj.tracks as Record<string, unknown> | undefined;
  if (
    !settings ||
    typeof settings !== 'object' ||
    !tracks ||
    typeof tracks !== 'object'
  ) {
    return { ok: false, reason: 'corrupt' };
  }

  if (
    settings.theme !== 'system' &&
    settings.theme !== 'light' &&
    settings.theme !== 'dark'
  ) {
    return { ok: false, reason: 'corrupt' };
  }
  if (settings.activeTrack !== 'smoke' && settings.activeTrack !== 'drink') {
    return { ok: false, reason: 'corrupt' };
  }

  const rawSmoke = tracks.smoke as Record<string, unknown> | undefined;
  const rawDrink = tracks.drink as Record<string, unknown> | undefined;
  if (!rawSmoke || typeof rawSmoke !== 'object' || !rawDrink || typeof rawDrink !== 'object') {
    return { ok: false, reason: 'corrupt' };
  }

  const smokeCounter = rawSmoke.counter as Record<string, unknown> | undefined;
  const drinkCounter = rawDrink.counter as Record<string, unknown> | undefined;
  if (!smokeCounter || typeof smokeCounter !== 'object' || !drinkCounter || typeof drinkCounter !== 'object') {
    return { ok: false, reason: 'corrupt' };
  }

  const smokeStartedAt = smokeCounter.startedAt === null ? null : isValidIsoUtc(smokeCounter.startedAt) ? smokeCounter.startedAt : undefined;
  const drinkStartedAt = drinkCounter.startedAt === null ? null : isValidIsoUtc(drinkCounter.startedAt) ? drinkCounter.startedAt : undefined;
  const cigs = validateNullableBoundInt(
    smokeCounter.cigarettesPerDay,
    PERSONAL_CIGARETTES_LIMITS.min,
    PERSONAL_CIGARETTES_LIMITS.max,
  );
  const packKopecks = validateNullableBoundInt(
    smokeCounter.packPriceKopecks,
    0,
    STORED_PACK_LIMIT * 100,
  );
  const weeklyKopecks = validateNullableBoundInt(
    drinkCounter.weeklySpendKopecks,
    0,
    STORED_WEEKLY_LIMIT * 100,
  );

  const smokeExpense = validateForeignExpense(smokeCounter.foreignExpense, STORED_PACK_LIMIT);
  const drinkExpense = validateForeignExpense(drinkCounter.foreignExpense, STORED_WEEKLY_LIMIT);
  if (
    smokeExpense === undefined ||
    drinkExpense === undefined ||
    (smokeExpense && packKopecks !== null) ||
    (drinkExpense && weeklyKopecks !== null) ||
    smokeStartedAt === undefined ||
    drinkStartedAt === undefined ||
    cigs === undefined ||
    packKopecks === undefined ||
    weeklyKopecks === undefined
  ) {
    return { ok: false, reason: 'corrupt' };
  }

  const smokeJournal = validateJournal(rawSmoke.journal);
  const drinkJournal = validateJournal(rawDrink.journal);
  const smokeAch = validateAchievements(rawSmoke.achievements);
  const drinkAch = validateAchievements(rawDrink.achievements);
  const smokeAttempts = validateAttempts(rawSmoke.previousAttempts);
  const drinkAttempts = validateAttempts(rawDrink.previousAttempts);
  const smokeReasons = validateReasons(rawSmoke.reasons);
  const drinkReasons = validateReasons(rawDrink.reasons);

  if (
    !smokeJournal ||
    !drinkJournal ||
    !smokeAch ||
    !drinkAch ||
    !smokeAttempts ||
    !drinkAttempts ||
    !smokeReasons ||
    !drinkReasons
  ) {
    return { ok: false, reason: 'corrupt' };
  }

  return {
    ok: true,
    snapshot: {
      schemaVersion: SCHEMA_VERSION,
      settings: {
        theme: settings.theme,
        activeTrack: settings.activeTrack,
      },
      tracks: {
        smoke: {
          counter: {
            startedAt: smokeStartedAt,
            cigarettesPerDay: cigs,
            packPriceKopecks: packKopecks,
            ...(smokeExpense && { foreignExpense: smokeExpense }),
          },
          journal: smokeJournal,
          achievements: smokeAch,
          previousAttempts: smokeAttempts,
          reasons: smokeReasons,
        },
        drink: {
          counter: {
            startedAt: drinkStartedAt,
            weeklySpendKopecks: weeklyKopecks,
            ...(drinkExpense && { foreignExpense: drinkExpense }),
          },
          journal: drinkJournal,
          achievements: drinkAch,
          previousAttempts: drinkAttempts,
          reasons: drinkReasons,
        },
      },
    },
  };
}

export function isValidLocalDateKey(dateKey: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < MIN_VALID_YEAR || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

export function isFutureLocalDateKey(dateKey: string, nowMs: number): boolean {
  if (!isValidLocalDateKey(dateKey)) return true;
  const todayKey = toLocalDateKey(new Date(nowMs));
  return dateKey > todayKey;
}

export function areJournalEntriesEqual(
  a: JournalEntryV1 | undefined,
  b: JournalEntryV1 | undefined,
): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return a.mood === b.mood && a.note === b.note;
}

export function upsertJournalEntry<T extends SmokeTrackStateV1 | DrinkTrackStateV1>(
  trackState: T,
  dateKey: string,
  mood: JournalMood,
  rawNote: string,
  nowMs: number,
): T {
  if (!isValidLocalDateKey(dateKey)) {
    throw new PersonalValidationError(t('personal.invalidJournalDate'));
  }
  if (isFutureLocalDateKey(dateKey, nowMs)) {
    throw new PersonalValidationError(t('personal.futureJournalDate'));
  }
  if (mood !== 'good' && mood !== 'hard' && mood !== 'slip') {
    throw new PersonalValidationError(t('personal.invalidMood'));
  }
  const normalizedNote = rawNote.trim();
  if (normalizedNote.length > JOURNAL_NOTE_MAX_LENGTH) {
    throw new PersonalValidationError(t('personal.noteTooLong', { JOURNAL_NOTE_MAX_LENGTH }));
  }

  // Запись срыва меняет только дневник и не сбрасывает счётчик автоматически.
  return {
    ...trackState,
    journal: {
      ...trackState.journal,
      [dateKey]: {
        mood,
        note: normalizedNote,
      },
    },
  };
}

export function deleteJournalEntry<T extends SmokeTrackStateV1 | DrinkTrackStateV1>(
  trackState: T,
  dateKey: string,
): T {
  if (!(dateKey in trackState.journal)) {
    return trackState;
  }
  const nextJournal = { ...trackState.journal };
  delete nextJournal[dateKey];
  return {
    ...trackState,
    journal: nextJournal,
  };
}

export function clearTrackData(
  snapshot: PersonalSnapshotV1,
  track: TrackId,
): PersonalSnapshotV1 {
  return {
    ...snapshot,
    tracks: {
      ...snapshot.tracks,
      [track]: track === 'smoke' ? createEmptySmokeTrack() : createEmptyDrinkTrack(),
    },
  };
}

export function areReasonsEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function normalizeReasonText(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new PersonalValidationError(t('personal.emptyReason'));
  }
  if (trimmed.length > REASON_MAX_LENGTH) {
    throw new PersonalValidationError(t('personal.reasonTooLong', { REASON_MAX_LENGTH }));
  }
  return trimmed;
}

export function addPersonalReason<T extends SmokeTrackStateV1 | DrinkTrackStateV1>(
  trackState: T,
  rawText: string,
): T {
  const normalized = normalizeReasonText(rawText);
  if (trackState.reasons.includes(normalized)) {
    throw new PersonalValidationError(t('personal.duplicateReason'));
  }
  return {
    ...trackState,
    reasons: [...trackState.reasons, normalized],
  };
}

export function updatePersonalReason<T extends SmokeTrackStateV1 | DrinkTrackStateV1>(
  trackState: T,
  index: number,
  rawText: string,
): T {
  if (!Number.isInteger(index) || index < 0 || index >= trackState.reasons.length) {
    throw new PersonalValidationError(t('personal.reasonNotFound'));
  }
  const normalized = normalizeReasonText(rawText);
  const duplicateIndex = trackState.reasons.indexOf(normalized);
  if (duplicateIndex !== -1 && duplicateIndex !== index) {
    throw new PersonalValidationError(t('personal.duplicateReason'));
  }
  const nextReasons = [...trackState.reasons];
  nextReasons[index] = normalized;
  return {
    ...trackState,
    reasons: nextReasons,
  };
}

export function deletePersonalReason<T extends SmokeTrackStateV1 | DrinkTrackStateV1>(
  trackState: T,
  index: number,
): T {
  if (!Number.isInteger(index) || index < 0 || index >= trackState.reasons.length) {
    throw new PersonalValidationError(t('personal.reasonNotFound'));
  }
  return {
    ...trackState,
    reasons: trackState.reasons.filter((_, i) => i !== index),
  };
}

export interface ExportPayloadV1 {
  format: typeof EXPORT_FORMAT;
  schemaVersion: typeof SCHEMA_VERSION;
  exportedAt: string;
  settings: PersonalSettingsV1;
  tracks: PersonalSnapshotV1['tracks'];
}

export function buildExportPayload(
  snapshot: PersonalSnapshotV1,
  nowMs: number = Date.now(),
): ExportPayloadV1 {
  return {
    format: EXPORT_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date(nowMs).toISOString(),
    settings: snapshot.settings,
    tracks: snapshot.tracks,
  };
}

export type SnapshotMigrationResult =
  | { ok: true; snapshot: PersonalSnapshotV1; migrated: boolean }
  | { ok: false; reason: 'corrupt' | 'unknown_version' };

/**
 * Валидирует снимок и атомарно дополняет необязательные поля v1 (например, previousAttempts),
 * если сохранена ранняя структура v1. Неизвестные версии и повреждённые данные отклоняются.
 */
export function migrateAndValidateSnapshot(raw: unknown): SnapshotMigrationResult {
  const direct = validateSnapshot(raw);
  if (direct.ok) {
    return { ok: true, snapshot: direct.snapshot, migrated: false };
  }

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, reason: 'corrupt' };
  }

  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== SCHEMA_VERSION) {
    return {
      ok: false,
      reason: typeof obj.schemaVersion === 'number' ? 'unknown_version' : 'corrupt',
    };
  }

  const tracks = obj.tracks as Record<string, unknown> | undefined;
  if (!tracks || typeof tracks !== 'object' || Array.isArray(tracks)) {
    return { ok: false, reason: 'corrupt' };
  }

  const normalizeTrackDefaults = (t: unknown) => {
    if (!t || typeof t !== 'object' || Array.isArray(t)) return t;
    const rec = t as Record<string, unknown>;
    return {
      ...rec,
      journal: rec.journal === undefined ? {} : rec.journal,
      achievements: rec.achievements === undefined ? {} : rec.achievements,
      previousAttempts: rec.previousAttempts === undefined ? [] : rec.previousAttempts,
      reasons: rec.reasons === undefined ? [] : rec.reasons,
    };
  };

  const candidate = {
    ...obj,
    tracks: {
      smoke: normalizeTrackDefaults(tracks.smoke),
      drink: normalizeTrackDefaults(tracks.drink),
    },
  };

  const revalidated = validateSnapshot(candidate);
  if (!revalidated.ok) {
    return { ok: false, reason: revalidated.reason };
  }
  return { ok: true, snapshot: revalidated.snapshot, migrated: true };
}
