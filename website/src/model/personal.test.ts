import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import {
  addPersonalReason,
  applyStartCorrection,
  areJournalEntriesEqual,
  areReasonsEqual,
  buildExportPayload,
  computeElapsed,
  computePersonalProgress,
  createEmptySnapshot,
  deleteJournalEntry,
  deletePersonalReason,
  kopecksToInputRubles,
  migrateAndValidateSnapshot,
  parseLocalDateTimeToUtcIso,
  parseOptionalInt,
  parseOptionalRublesToKopecks,
  previewStartCorrection,
  restartTrackCounter,
  syncAllTrackAchievements,
  toLocalDateKey,
  updatePersonalReason,
  upsertJournalEntry,
  utcIsoToLocalParts,
  validateSnapshot,
} from './personal.ts';
import {
  DB_NAME,
  META_KEY,
  SNAPSHOT_KEY,
  STORE_NAME,
  deleteAllPersonalData,
  deleteTrackPersonalData,
  loadPersonalSnapshot,
  mutatePersonalSnapshot,
} from '../storage/personalDb.ts';

function createFakeIndexedDb(initialRecords: Record<string, unknown> = {}, failOpenWith?: Error, abortBeforeCommit = false) {
  const stores = new Map<string, Map<string, unknown>>();
  stores.set(STORE_NAME, new Map(Object.entries(initialRecords)));

  const fakeDb = {
    objectStoreNames: {
      contains: (name: string) => stores.has(name),
    },
    createObjectStore: (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
    },
    transaction: (storeName: string, _mode: string) => {
      const committed = stores.get(storeName)!;
      const storeMap = new Map(committed);
      let aborted = false;
      let pending = 0;
      const tx: Record<string, unknown> = {
        error: null,
        oncomplete: null as (() => void) | null,
        onabort: null as (() => void) | null,
        onerror: null as (() => void) | null,
        abort: () => {
          if (aborted) return;
          aborted = true;
          queueMicrotask(() => {
            if (typeof tx.onabort === 'function') (tx.onabort as () => void)();
          });
        },
        objectStore: () => {
          const scheduleDone = () => {
            pending -= 1;
            if (!aborted && pending === 0) {
              queueMicrotask(() => {
                if (!aborted && typeof tx.oncomplete === 'function') {
                  if (abortBeforeCommit && _mode === 'readwrite') {
                    (tx.abort as () => void)();
                    return;
                  }
                  if (_mode === 'readwrite') {
                    committed.clear();
                    for (const [key, value] of storeMap) committed.set(key, value);
                  }
                  (tx.oncomplete as () => void)();
                }
              });
            }
          };

          return {
            get: (key: string) => {
              pending += 1;
              const req: Record<string, unknown> = { result: undefined, error: null };
              queueMicrotask(() => {
                if (!aborted) {
                  req.result = storeMap.has(key)
                    ? structuredClone(storeMap.get(key))
                    : undefined;
                  if (typeof req.onsuccess === 'function') (req.onsuccess as () => void)();
                }
                scheduleDone();
              });
              return req;
            },
            put: (value: unknown, key: string) => {
              pending += 1;
              const req: Record<string, unknown> = { result: key, error: null };
              queueMicrotask(() => {
                if (!aborted) {
                  storeMap.set(key, structuredClone(value));
                  if (typeof req.onsuccess === 'function') (req.onsuccess as () => void)();
                }
                scheduleDone();
              });
              return req;
            },
            delete: (key: string) => {
              pending += 1;
              const req: Record<string, unknown> = { result: undefined, error: null };
              queueMicrotask(() => {
                if (!aborted) {
                  storeMap.delete(key);
                  if (typeof req.onsuccess === 'function') (req.onsuccess as () => void)();
                }
                scheduleDone();
              });
              return req;
            },
          };
        },
      };
      return tx;
    },
    close: () => {},
  };

  return {
    stores,
    indexedDB: {
      open: (_name: string, _version: number) => {
        if (failOpenWith) throw failOpenWith;
        const req: Record<string, unknown> = { result: fakeDb, error: null };
        queueMicrotask(() => {
          if (typeof req.onupgradeneeded === 'function') (req.onupgradeneeded as () => void)();
          if (typeof req.onsuccess === 'function') (req.onsuccess as () => void)();
        });
        return req;
      },
    },
  };
}

describe('personal data model v1 & validation', () => {
  it('creates an empty snapshot with schemaVersion 1 and default settings', () => {
    const snap = createEmptySnapshot();
    assert.equal(snap.schemaVersion, 1);
    assert.deepEqual(snap.settings, { theme: 'system', activeTrack: 'smoke' });
    assert.equal(snap.tracks.smoke.counter.startedAt, null);
    assert.equal(snap.tracks.smoke.counter.cigarettesPerDay, null);
    assert.equal(snap.tracks.smoke.counter.packPriceKopecks, null);
    assert.equal(snap.tracks.drink.counter.startedAt, null);
    assert.equal(snap.tracks.drink.counter.weeklySpendKopecks, null);
    assert.equal(validateSnapshot(snap).ok, true);
  });

  it('rejects unknown schema versions and corrupted snapshots', () => {
    const snap = createEmptySnapshot() as unknown as Record<string, unknown>;
    assert.deepEqual(validateSnapshot({ ...snap, schemaVersion: 2 }), {
      ok: false,
      reason: 'unknown_version',
    });
    assert.deepEqual(validateSnapshot(null), { ok: false, reason: 'corrupt' });
    assert.deepEqual(
      validateSnapshot({ ...snap, settings: { theme: 'neon', activeTrack: 'smoke' } }),
      { ok: false, reason: 'corrupt' },
    );
  });

  it('rejects future dates and invalid calendar dates while preserving local round-trip', () => {
    const nowMs = Date.UTC(2026, 10, 28, 16, 0, 0);
    const future = parseLocalDateTimeToUtcIso('2099-01-01', '12:00', nowMs);
    assert.deepEqual(future, { ok: false, error: 'Дата и время старта не могут быть в будущем.' });
    assert.deepEqual(parseLocalDateTimeToUtcIso('', '12:00', nowMs), {
      ok: false, error: 'Укажите дату старта.',
    });
    assert.deepEqual(parseLocalDateTimeToUtcIso('2026-11-20', '', nowMs), {
      ok: false, error: 'Укажите время старта.',
    });
    assert.equal(future.ok, false);

    const invalidDate = parseLocalDateTimeToUtcIso('2026-02-30', '10:00', nowMs);
    assert.equal(invalidDate.ok, false);

    const valid = parseLocalDateTimeToUtcIso('2026-11-20', '08:30', nowMs);
    assert.equal(valid.ok, true);
    if (valid.ok) {
      const roundTrip = utcIsoToLocalParts(valid.iso);
      assert.deepEqual(roundTrip, { dateYmd: '2026-11-20', timeHm: '08:30' });
    }
  });

  it('distinguishes unset base (null) from explicit zero spend (0)', () => {
    assert.deepEqual(parseOptionalInt('', 0, 120), { ok: true, value: null });
    assert.deepEqual(parseOptionalInt('0', 0, 120), { ok: true, value: 0 });
    assert.deepEqual(parseOptionalRublesToKopecks('', 10000), { ok: true, value: null });
    assert.deepEqual(parseOptionalRublesToKopecks('0', 10000), { ok: true, value: 0 });
    assert.equal(kopecksToInputRubles(null), '');
    assert.equal(kopecksToInputRubles(0), '0');
    assert.equal(kopecksToInputRubles(25000), '250');
  });
});

describe('elapsed time, savings, and track independence', () => {
  it('computes full 24h days with lower bound 0 even if system clock moves backward', () => {
    const startedAt = '2026-11-28T10:00:00.000Z';
    assert.deepEqual(computeElapsed(startedAt, Date.parse('2026-11-28T09:00:00.000Z')), {
      elapsedMs: 0,
      fullDays: 0,
      hours: 0,
      minutes: 0,
    });
    assert.deepEqual(computeElapsed(startedAt, Date.parse('2026-11-29T09:59:59.000Z')), {
      elapsedMs: 86_399_000,
      fullDays: 0,
      hours: 23,
      minutes: 59,
    });
    assert.deepEqual(computeElapsed(startedAt, Date.parse('2026-11-29T10:00:00.000Z')), {
      elapsedMs: 86_400_000,
      fullDays: 1,
      hours: 0,
      minutes: 0,
    });
  });

  it('calculates savings accurately for smoke and drink and separates null from 0', () => {
    const snap = createEmptySnapshot();
    const nowMs = Date.parse('2026-11-28T12:00:00.000Z');
    snap.tracks.smoke.counter.startedAt = '2026-11-14T12:00:00.000Z'; // 14 days

    // Unset base
    const unsetView = computePersonalProgress('smoke', snap.tracks.smoke, nowMs);
    assert.equal(unsetView.hasStarted, true);
    assert.equal(unsetView.hasBase, false);
    assert.equal(unsetView.savedRub, null);
    assert.equal(unsetView.avoidedCount, null);

    // Zero full days -> orbital ring progress must be 0%
    const zeroDaySnap = createEmptySnapshot();
    zeroDaySnap.tracks.smoke.counter.startedAt = '2026-11-28T06:00:00.000Z';
    const zeroDayView = computePersonalProgress('smoke', zeroDaySnap.tracks.smoke, nowMs);
    assert.equal(zeroDayView.elapsed.fullDays, 0);
    assert.equal(zeroDayView.ringRatio, 0);

    // Explicit zero base
    snap.tracks.smoke.counter.cigarettesPerDay = 0;
    snap.tracks.smoke.counter.packPriceKopecks = 0;
    const zeroView = computePersonalProgress('smoke', snap.tracks.smoke, nowMs);
    assert.equal(zeroView.hasBase, true);
    assert.equal(zeroView.savedRub, 0);
    assert.equal(zeroView.avoidedCount, 0);

    // Real base
    snap.tracks.smoke.counter.cigarettesPerDay = 20;
    snap.tracks.smoke.counter.packPriceKopecks = 25000;
    const smokeView = computePersonalProgress('smoke', snap.tracks.smoke, nowMs);
    assert.equal(smokeView.savedRub, 3500);
    assert.equal(smokeView.avoidedCount, 280);

    // Drink remains independent and empty
    const emptyDrinkView = computePersonalProgress('drink', snap.tracks.drink, nowMs);
    assert.equal(emptyDrinkView.hasStarted, false);
    assert.equal(emptyDrinkView.elapsed.fullDays, 0);
    assert.equal(emptyDrinkView.ringRatio, 0);
    assert.equal(emptyDrinkView.unlockedCount, 0);

    // Drink savings calculation: null base, explicit 0 base, exact 14d, fractional 1d
    snap.tracks.drink.counter.startedAt = '2026-11-14T12:00:00.000Z';
    const drinkUnsetView = computePersonalProgress('drink', snap.tracks.drink, nowMs);
    assert.equal(drinkUnsetView.hasBase, false);
    assert.equal(drinkUnsetView.savedRub, null);

    snap.tracks.drink.counter.weeklySpendKopecks = 0;
    const drinkZeroView = computePersonalProgress('drink', snap.tracks.drink, nowMs);
    assert.equal(drinkZeroView.hasBase, true);
    assert.equal(drinkZeroView.savedRub, 0);
    assert.equal(drinkZeroView.savedFormatted, '0 ₽');

    snap.tracks.drink.counter.weeklySpendKopecks = 210000;
    const drinkExactView = computePersonalProgress('drink', snap.tracks.drink, nowMs);
    assert.equal(drinkExactView.savedRub, 4200);
    assert.equal(drinkExactView.savedFormatted, '4\u00a0200 ₽');

    snap.tracks.drink.counter.startedAt = '2026-11-27T12:00:00.000Z'; // 1 day
    snap.tracks.drink.counter.weeklySpendKopecks = 100000; // 1000 RUB/week
    const drinkFractionalView = computePersonalProgress('drink', snap.tracks.drink, nowMs);
    assert.ok(drinkFractionalView.savedRub !== null && Math.abs(drinkFractionalView.savedRub - 1000 / 7) < 1e-9);
    assert.equal(drinkFractionalView.savedFormatted, '143 ₽');
  });

  it('shows the threshold dates for backdated starts even when milestones were recorded later', () => {
    const snapshot = createEmptySnapshot();
    snapshot.tracks.smoke.counter.startedAt = '2026-11-15T10:00:00.000Z';
    const recordedAt = '2026-11-29T10:00:00.000Z';
    const nowMs = Date.parse(recordedAt);
    const saved = syncAllTrackAchievements(snapshot, nowMs);
    const progress = computePersonalProgress('smoke', saved.tracks.smoke, nowMs);

    assert.equal(saved.tracks.smoke.achievements['1d'], recordedAt);
    assert.deepEqual(
      progress.milestones.slice(0, 5).map((milestone) => milestone.reachedAt),
      ['2026-11-16T10:00:00.000Z', '2026-11-18T10:00:00.000Z', '2026-11-22T10:00:00.000Z', recordedAt, null],
    );
    assert.deepEqual(
      computePersonalProgress('smoke', snapshot.tracks.smoke, nowMs).milestones,
      progress.milestones,
    );
  });

  it('syncs achievements without duplicates and keeps smoke and drink independent', () => {
    const snap = createEmptySnapshot();
    const nowMs = Date.parse('2026-11-28T12:00:00.000Z');
    snap.tracks.smoke.counter.startedAt = '2026-11-20T12:00:00.000Z'; // 8 days -> 1d, 3d, 7d

    const synced1 = syncAllTrackAchievements(snap, nowMs);
    assert.deepEqual(Object.keys(synced1.tracks.smoke.achievements), ['1d', '3d', '7d']);
    assert.deepEqual(synced1.tracks.drink.achievements, {});

    // Second sync at later time does not overwrite existing unlockedAt timestamps
    const laterMs = Date.parse('2026-11-29T12:00:00.000Z'); // 9 days
    const synced2 = syncAllTrackAchievements(synced1, laterMs);
    assert.equal(synced2, synced1);
  });
});

describe('restart and start date correction rules', () => {
  it('requires explicit restart and archives previous attempt and achievements in history', () => {
    const snap = createEmptySnapshot();
    const t0 = '2026-10-01T10:00:00.000Z';
    const restartAt = '2026-11-10T10:00:00.000Z'; // 40 days completed
    const nowMs = Date.parse('2026-11-10T10:00:00.000Z');

    snap.tracks.smoke.counter = {
      startedAt: t0,
      cigarettesPerDay: 15,
      packPriceKopecks: 22000,
    };
    snap.tracks.smoke.journal['2026-10-15'] = { mood: 'slip', note: 'Тяжёлый вечер' };
    snap.tracks.smoke.reasons = ['Дышать легко'];

    // Restarting smoke archives attempt & keeps journal, base, reasons
    const restarted = restartTrackCounter(snap.tracks.smoke, restartAt, nowMs);
    assert.equal(restarted.counter.startedAt, restartAt);
    assert.equal(restarted.counter.cigarettesPerDay, 15);
    assert.deepEqual(restarted.journal['2026-10-15'], { mood: 'slip', note: 'Тяжёлый вечер' });
    assert.deepEqual(restarted.reasons, ['Дышать легко']);
    assert.deepEqual(restarted.achievements, {});
    assert.equal(restarted.previousAttempts.length, 1);
    assert.equal(restarted.previousAttempts[0].startedAt, t0);
    assert.equal(restarted.previousAttempts[0].endedAt, restartAt);
    assert.equal(restarted.previousAttempts[0].daysCompleted, 40);
    assert.deepEqual(
      Object.keys(restarted.previousAttempts[0].achievements),
      ['1d', '3d', '7d', '14d', '30d'],
    );
  });

  it('recalculates current attempt on start correction without mutating previous attempts history', () => {
    const snap = createEmptySnapshot();
    const nowMs = Date.parse('2026-11-28T12:00:00.000Z');
    snap.tracks.drink.counter = {
      startedAt: '2026-11-20T12:00:00.000Z',
      weeklySpendKopecks: 210000,
    };
    const afterRestart = restartTrackCounter(
      snap.tracks.drink,
      '2026-11-26T12:00:00.000Z', // 2 days ago -> 1d unlocked
      nowMs,
    );
    assert.equal(afterRestart.previousAttempts.length, 1);
    const archivedSnapshot = structuredClone(afterRestart.previousAttempts);

    // Fix start date of current attempt to 10 days ago -> 1d, 3d, 7d
    const preview = previewStartCorrection(
      afterRestart,
      '2026-11-18T12:00:00.000Z',
      nowMs,
    );
    assert.equal(preview.previousDays, 2);
    assert.equal(preview.newDays, 10);
    assert.equal(preview.previousUnlockedCount, 1);
    assert.equal(preview.newUnlockedCount, 3);

    const corrected = applyStartCorrection(
      afterRestart,
      '2026-11-18T12:00:00.000Z',
      nowMs,
    );
    assert.deepEqual(Object.keys(corrected.achievements), ['1d', '3d', '7d']);
    assert.deepEqual(corrected.previousAttempts, archivedSnapshot);

    // Fix start date forward (later) to yesterday (1 day) -> only 1d remains
    const correctedForward = applyStartCorrection(
      corrected,
      '2026-11-27T12:00:00.000Z',
      nowMs,
    );
    assert.deepEqual(Object.keys(correctedForward.achievements), ['1d']);
    assert.deepEqual(correctedForward.previousAttempts, archivedSnapshot);
  });

  it('computes archived achievements at restartMs for backdated restart and forbids restart before start', () => {
    const nowMs = Date.parse('2026-11-20T10:00:00.000Z');
    const startedAt = '2026-11-01T10:00:00.000Z';
    const restartAt = '2026-11-06T10:00:00.000Z'; // 5 days into attempt (14 days before nowMs)

    const snap = createEmptySnapshot();
    snap.tracks.smoke.counter = {
      startedAt,
      cigarettesPerDay: 20,
      packPriceKopecks: 25000,
    };
    // Simulate achievements already synced up to nowMs (19 days -> 1d, 3d, 7d, 14d)
    snap.tracks.smoke.achievements = {
      '1d': '2026-11-02T10:00:00.000Z',
      '3d': '2026-11-04T10:00:00.000Z',
      '7d': '2026-11-08T10:00:00.000Z',
      '14d': '2026-11-15T10:00:00.000Z',
    };

    const restarted = restartTrackCounter(snap.tracks.smoke, restartAt, nowMs);
    assert.equal(restarted.previousAttempts.length, 1);
    const archived = restarted.previousAttempts[0];
    // Archived attempt lasted 5 days: only 1d and 3d match restartMs, NOT 7d/14d
    assert.equal(archived.daysCompleted, 5);
    assert.deepEqual(Object.keys(archived.achievements), ['1d', '3d']);
    assert.equal(archived.achievements['1d'], '2026-11-02T10:00:00.000Z');
    assert.equal(archived.achievements['3d'], '2026-11-04T10:00:00.000Z');

    // New attempt starting Nov 6 has 14 days by Nov 20 -> 1d, 3d, 7d, 14d unlocked
    assert.equal(restarted.counter.startedAt, restartAt);
    assert.deepEqual(Object.keys(restarted.achievements), ['1d', '3d', '7d', '14d']);

    // Restart earlier than current attempt start must throw
    assert.throws(
      () => restartTrackCounter(snap.tracks.smoke, '2026-10-31T10:00:00.000Z', nowMs),
      /раньше начала текущей попытки/,
    );
  });
});

describe('clock jumps, DST transitions, and durations over one year', () => {
  const originalTz = process.env.TZ;

  afterEach(() => {
    if (originalTz === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = originalTz;
    }
  });

  it('handles forward and backward system clock jumps safely', () => {
    const snap = createEmptySnapshot();
    const startIso = '2026-11-01T12:00:00.000Z';
    snap.tracks.smoke.counter = {
      startedAt: startIso,
      cigarettesPerDay: 20,
      packPriceKopecks: 20000,
    };

    // Jump forward +45 days
    const jumpForwardMs = Date.parse('2026-12-16T12:00:00.000Z');
    const syncedForward = syncAllTrackAchievements(snap, jumpForwardMs);
    assert.deepEqual(Object.keys(syncedForward.tracks.smoke.achievements), [
      '1d',
      '3d',
      '7d',
      '14d',
      '30d',
    ]);

    // Jump backward before start -> elapsed stays 0, existing achievements preserved
    const jumpBeforeStartMs = Date.parse('2026-10-30T12:00:00.000Z');
    const viewBack = computePersonalProgress(
      'smoke',
      syncedForward.tracks.smoke,
      jumpBeforeStartMs,
    );
    assert.equal(viewBack.elapsed.fullDays, 0);
    assert.equal(viewBack.elapsed.elapsedMs, 0);
    assert.equal(viewBack.ringRatio, 0);
    assert.equal(viewBack.unlockedCount, 5);
    assert.equal(viewBack.milestones.filter((m) => m.isNext).length, 1);
    assert.equal(viewBack.milestones.find((m) => m.isNext)?.reached, false);
    assert.equal(viewBack.nextMilestone?.id, viewBack.milestones.find((m) => !m.reached)?.id);
    assert.ok(viewBack.milestones.filter((m) => m.reached).every((m) => !m.isNext && m.remainingDays === 0));
  });

  it('handles durations over one year (>365 days) cleanly', () => {
    const snap = createEmptySnapshot();
    const startMs = Date.parse('2025-01-01T00:00:00.000Z');
    const now401Ms = startMs + 401 * 86_400_000;
    snap.tracks.smoke.counter = {
      startedAt: new Date(startMs).toISOString(),
      cigarettesPerDay: 20,
      packPriceKopecks: 25000,
    };

    const synced = syncAllTrackAchievements(snap, now401Ms);
    const view = computePersonalProgress('smoke', synced.tracks.smoke, now401Ms);
    assert.equal(view.elapsed.fullDays, 401);
    assert.equal(view.daysWord, 'день');
    assert.equal(view.nextMilestone, null);
    assert.equal(view.remainingToNextDays, 0);
    assert.equal(view.ringRatio, 1);
    assert.equal(view.unlockedCount, 8);
    assert.equal(view.savedRub, 100250);
    assert.equal(view.avoidedCount, 8020);
  });

  it('rejects skipped spring-forward DST hour and handles repeated fall-back hour and 23h/25h days', () => {
    process.env.TZ = 'America/New_York';
    const futureBoundMs = Date.UTC(2027, 0, 1);

    // Spring forward 2026-03-08: 02:00 -> 03:00 (02:30 does not exist)
    const skipped = parseLocalDateTimeToUtcIso('2026-03-08', '02:30', futureBoundMs);
    assert.equal(skipped.ok, false);

    // 23-hour spring-forward day: 2026-03-08 00:00 EST -> 2026-03-09 00:00 EDT is only 23 hours
    const springStart = parseLocalDateTimeToUtcIso('2026-03-08', '00:00', futureBoundMs);
    const springNextMidnight = parseLocalDateTimeToUtcIso('2026-03-09', '00:00', futureBoundMs);
    const springOneAm = parseLocalDateTimeToUtcIso('2026-03-09', '01:00', futureBoundMs);
    assert.equal(springStart.ok && springNextMidnight.ok && springOneAm.ok, true);
    if (springStart.ok && springNextMidnight.ok && springOneAm.ok) {
      assert.deepEqual(
        computeElapsed(springStart.iso, Date.parse(springNextMidnight.iso)),
        { elapsedMs: 23 * 3_600_000, fullDays: 0, hours: 23, minutes: 0 },
      );
      assert.deepEqual(
        computeElapsed(springStart.iso, Date.parse(springOneAm.iso)),
        { elapsedMs: 24 * 3_600_000, fullDays: 1, hours: 0, minutes: 0 },
      );
    }

    // Fall back 2026-11-01: 01:30 repeated hour is valid, and 00:00 EDT -> 00:00 EST next day is 25 hours
    const repeated = parseLocalDateTimeToUtcIso('2026-11-01', '01:30', futureBoundMs);
    assert.equal(repeated.ok, true);
    if (repeated.ok) {
      assert.deepEqual(utcIsoToLocalParts(repeated.iso), {
        dateYmd: '2026-11-01',
        timeHm: '01:30',
      });
    }
    const fallStart = parseLocalDateTimeToUtcIso('2026-11-01', '00:00', futureBoundMs);
    const fallNextMidnight = parseLocalDateTimeToUtcIso('2026-11-02', '00:00', futureBoundMs);
    assert.equal(fallStart.ok && fallNextMidnight.ok, true);
    if (fallStart.ok && fallNextMidnight.ok) {
      assert.deepEqual(
        computeElapsed(fallStart.iso, Date.parse(fallNextMidnight.iso)),
        { elapsedMs: 25 * 3_600_000, fullDays: 1, hours: 1, minutes: 0 },
      );
    }
  });
});

describe('IndexedDB persistence and recovery', () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      globalThis.window = originalWindow;
    }
  });

  it('persists settings and progress across reload and isolates tracks', async () => {
    const fake = createFakeIndexedDb();
    (globalThis as unknown as Record<string, unknown>).window = { indexedDB: fake.indexedDB };

    const initial = await loadPersonalSnapshot(Date.parse('2026-11-28T12:00:00.000Z'));
    assert.equal(initial.status, 'ready');
    if (initial.status === 'ready') {
      assert.equal(initial.isEmpty, true);
    }

    const saveRes = await mutatePersonalSnapshot(
      (cur) => ({
        ...cur,
        settings: { theme: 'dark', activeTrack: 'drink' },
        tracks: {
          ...cur.tracks,
          drink: {
            ...cur.tracks.drink,
            counter: {
              startedAt: '2026-11-21T12:00:00.000Z',
              weeklySpendKopecks: 140000,
            },
          },
        },
      }),
      Date.parse('2026-11-28T12:00:00.000Z'),
    );
    assert.equal(saveRes.status, 'saved');

    // Simulate page reload reading back from the same IndexedDB store
    const reloaded = await loadPersonalSnapshot(Date.parse('2026-11-28T12:00:00.000Z'));
    assert.equal(reloaded.status, 'ready');
    if (reloaded.status === 'ready') {
      assert.equal(reloaded.isEmpty, false);
      assert.deepEqual(reloaded.snapshot.settings, { theme: 'dark', activeTrack: 'drink' });
      assert.equal(reloaded.snapshot.tracks.drink.counter.weeklySpendKopecks, 140000);
      assert.deepEqual(Object.keys(reloaded.snapshot.tracks.drink.achievements), ['1d', '3d', '7d']);
      assert.equal(reloaded.snapshot.tracks.smoke.counter.startedAt, null);
    }
    assert.ok(DB_NAME.length > 0);
  });

  it('reports unavailable storage without pretending to save', async () => {
    const fake = createFakeIndexedDb({}, new Error('SecurityError: IndexedDB disabled'));
    (globalThis as unknown as Record<string, unknown>).window = { indexedDB: fake.indexedDB };

    const loadRes = await loadPersonalSnapshot();
    assert.equal(loadRes.status, 'unavailable');

    const saveRes = await mutatePersonalSnapshot((c) => c);
    assert.equal(saveRes.status, 'error');
  });

  it('suspends writes when stored data is corrupted or has unknown schema version', async () => {
    const fake = createFakeIndexedDb({
      [SNAPSHOT_KEY]: { schemaVersion: 99, corrupted: true },
    });
    (globalThis as unknown as Record<string, unknown>).window = { indexedDB: fake.indexedDB };

    const loadRes = await loadPersonalSnapshot();
    assert.equal(loadRes.status, 'corrupt');

    const saveRes = await mutatePersonalSnapshot((c) => c);
    assert.equal(saveRes.status, 'error');
    // Verify original raw record was not overwritten
    assert.deepEqual(fake.stores.get(STORE_NAME)?.get(SNAPSHOT_KEY), {
      schemaVersion: 99,
      corrupted: true,
    });
  });

  it('reads the saved theme without writing achievement updates in read-only mode', async () => {
    const snapshot = createEmptySnapshot();
    snapshot.settings.theme = 'dark';
    snapshot.tracks.smoke.counter.startedAt = '2026-11-18T12:00:00.000Z';

    const fake = createFakeIndexedDb({ [SNAPSHOT_KEY]: snapshot });
    (globalThis as unknown as Record<string, unknown>).window = { indexedDB: fake.indexedDB };

    const result = await loadPersonalSnapshot(Date.parse('2026-11-28T12:00:00.000Z'), {
      readOnly: true,
    });
    assert.equal(result.status, 'ready');
    if (result.status !== 'ready') return;
    assert.equal(result.snapshot.settings.theme, 'dark');
    assert.deepEqual(fake.stores.get(STORE_NAME)?.get(SNAPSHOT_KEY), snapshot);
    assert.equal(fake.stores.get(STORE_NAME)?.has(META_KEY), false);
  });

  it('does not overwrite concurrent tab writes during loadPersonalSnapshot achievement sync', async () => {
    const nowMs = Date.parse('2026-11-28T12:00:00.000Z');
    const initial = createEmptySnapshot();
    initial.tracks.smoke.counter = {
      startedAt: '2026-11-18T12:00:00.000Z', // 10 days -> needs achievement sync
      cigarettesPerDay: 20,
      packPriceKopecks: 25000,
    };

    const fake = createFakeIndexedDb({ [SNAPSHOT_KEY]: initial });
    const storeMap = fake.stores.get(STORE_NAME)!;
    let firstReadonlyDone = false;

    const origOpen = fake.indexedDB.open;
    fake.indexedDB.open = (name: string, version: number) => {
      const req = origOpen(name, version);
      const origOnSuccess = req.onsuccess;
      // Wrap db.transaction on the 2nd open (the readwrite sync transaction) to inject a concurrent Tab 2 write
      queueMicrotask(() => {
        if (firstReadonlyDone) {
          const concurrent = storeMap.get(SNAPSHOT_KEY) as ReturnType<typeof createEmptySnapshot>;
          concurrent.settings.theme = 'dark';
          concurrent.tracks.drink.counter = {
            startedAt: '2026-11-25T12:00:00.000Z',
            weeklySpendKopecks: 140000,
          };
          storeMap.set(SNAPSHOT_KEY, structuredClone(concurrent));
        }
        firstReadonlyDone = true;
        if (typeof origOnSuccess === 'function') (origOnSuccess as () => void)();
      });
      return req;
    };

    (globalThis as unknown as Record<string, unknown>).window = { indexedDB: fake.indexedDB };

    const loaded = await loadPersonalSnapshot(nowMs);
    assert.equal(loaded.status, 'ready');
    if (loaded.status === 'ready') {
      // Tab 2's theme and drink counter must survive, AND smoke+drink achievements must be synced
      assert.equal(loaded.snapshot.settings.theme, 'dark');
      assert.equal(loaded.snapshot.tracks.drink.counter.weeklySpendKopecks, 140000);
      assert.deepEqual(Object.keys(loaded.snapshot.tracks.smoke.achievements), ['1d', '3d', '7d']);
      assert.deepEqual(Object.keys(loaded.snapshot.tracks.drink.achievements), ['1d', '3d']);

      // Verify final contents actually stored in IndexedDB match without overwriting Tab 2
      const storedFinal = storeMap.get(SNAPSHOT_KEY) as ReturnType<typeof createEmptySnapshot>;
      assert.ok(storedFinal);
      assert.deepEqual(storedFinal, loaded.snapshot);
      assert.equal(storedFinal.settings.theme, 'dark');
      assert.equal(storedFinal.tracks.drink.counter.weeklySpendKopecks, 140000);
    }
  });
});

describe('diary CRUD, export, migration, deletion, and cross-tab conflicts (stage 4)', () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      globalThis.window = originalWindow;
    }
  });

  it('upserts, updates, and deletes diary entries by local YYYY-MM-DD without resetting counter on slip', () => {
    const nowMs = new Date(2026, 10, 28, 23, 30, 0).getTime(); // late local evening
    const localKey = toLocalDateKey(new Date(nowMs));
    assert.equal(localKey, '2026-11-28');

    const snap = createEmptySnapshot();
    snap.tracks.smoke.counter.startedAt = '2026-11-20T10:00:00.000Z';

    const withEntry = upsertJournalEntry(
      snap.tracks.smoke,
      localKey,
      'good',
      '  Прогулка после ужина  ',
      nowMs,
    );
    assert.deepEqual(withEntry.journal[localKey], {
      mood: 'good',
      note: 'Прогулка после ужина',
    });

    // Updating to slip does NOT reset counter.startedAt
    const withSlip = upsertJournalEntry(withEntry, localKey, 'slip', 'Трудный момент', nowMs);
    assert.equal(withSlip.counter.startedAt, '2026-11-20T10:00:00.000Z');
    assert.deepEqual(withSlip.journal[localKey], { mood: 'slip', note: 'Трудный момент' });

    // Future date and invalid calendar date are rejected
    assert.throws(
      () => upsertJournalEntry(withSlip, '2026-11-29', 'good', '', nowMs),
      /будущую дату/,
    );
    assert.throws(
      () => upsertJournalEntry(withSlip, '2026-02-30', 'good', '', nowMs),
      /Некорректный формат/,
    );

    // Note > 240 chars is rejected
    assert.throws(
      () => upsertJournalEntry(withSlip, localKey, 'good', 'а'.repeat(241), nowMs),
      /240/,
    );

    // Deleting entry removes only that date key
    const deleted = deleteJournalEntry(withSlip, localKey);
    assert.equal(localKey in deleted.journal, false);
    assert.equal(deleted.counter.startedAt, '2026-11-20T10:00:00.000Z');
  });

  it('builds versioned export payload and migrates minimal v1 snapshots atomically', () => {
    const snap = createEmptySnapshot();
    const nowMs = Date.parse('2026-11-28T15:00:00.000Z');
    snap.tracks.smoke.journal['2026-11-28'] = { mood: 'hard', note: 'Помогло дыхание' };

    const exported = buildExportPayload(snap, nowMs);
    assert.equal(exported.format, 'nebudu');
    assert.equal(exported.schemaVersion, 1);
    assert.equal(exported.exportedAt, '2026-11-28T15:00:00.000Z');
    assert.deepEqual(exported.tracks.smoke.journal['2026-11-28'], {
      mood: 'hard',
      note: 'Помогло дыхание',
    });

    // Minimal v1 object missing optional arrays (previousAttempts, reasons) migrates cleanly
    const legacyV1 = {
      schemaVersion: 1,
      settings: { theme: 'light', activeTrack: 'smoke' },
      tracks: {
        smoke: {
          counter: { startedAt: '2026-11-20T10:00:00.000Z', cigarettesPerDay: 10, packPriceKopecks: 20000 },
          journal: { '2026-11-21': { mood: 'good', note: '' } },
          achievements: {},
        },
        drink: {
          counter: { startedAt: null, weeklySpendKopecks: null },
          journal: {},
          achievements: {},
        },
      },
    };
    const migrated = migrateAndValidateSnapshot(legacyV1);
    assert.equal(migrated.ok, true);
    if (migrated.ok) {
      assert.equal(migrated.migrated, true);
      assert.deepEqual(migrated.snapshot.tracks.smoke.previousAttempts, []);
      assert.deepEqual(migrated.snapshot.tracks.smoke.reasons, []);
    }
  });

  it('deletes a single track independently and rejects stale writes after either deletion', async () => {
    const nowMs = Date.parse('2026-11-28T12:00:00.000Z');
    const fake = createFakeIndexedDb();
    (globalThis as unknown as Record<string, unknown>).window = { indexedDB: fake.indexedDB };

    const init = await loadPersonalSnapshot(nowMs);
    assert.equal(init.status, 'ready');
    if (init.status !== 'ready') return;

    const saved = await mutatePersonalSnapshot(
      (cur) => ({
        ...cur,
        settings: { theme: 'dark', activeTrack: 'smoke' },
        tracks: {
          smoke: {
            ...cur.tracks.smoke,
            counter: { startedAt: '2026-11-20T12:00:00.000Z', cigarettesPerDay: 20, packPriceKopecks: 25000 },
            journal: { '2026-11-28': { mood: 'good', note: 'Ок' } },
          },
          drink: {
            ...cur.tracks.drink,
            counter: { startedAt: '2026-11-21T12:00:00.000Z', weeklySpendKopecks: 140000 },
            journal: { '2026-11-28': { mood: 'hard', note: 'Держусь' } },
          },
        },
      }),
      nowMs,
      { expectedResetEpoch: init.meta.resetEpoch },
    );
    assert.equal(saved.status, 'saved');
    if (saved.status !== 'saved') return;

    // Delete only smoke track
    const afterTrackDelete = await deleteTrackPersonalData(
      'smoke',
      saved.meta.resetEpoch,
      nowMs,
    );
    assert.equal(afterTrackDelete.status, 'saved');
    if (afterTrackDelete.status === 'saved') {
      assert.equal(afterTrackDelete.snapshot.tracks.smoke.counter.startedAt, null);
      assert.deepEqual(afterTrackDelete.snapshot.tracks.smoke.journal, {});
      assert.equal(afterTrackDelete.snapshot.tracks.drink.counter.weeklySpendKopecks, 140000);
      assert.equal(afterTrackDelete.snapshot.tracks.drink.journal['2026-11-28']?.mood, 'hard');
      assert.equal(afterTrackDelete.snapshot.settings.theme, 'dark');
    }

    const staleTrackWrite = await mutatePersonalSnapshot(
      (cur) => ({
        ...cur,
        tracks: {
          ...cur.tracks,
          smoke: upsertJournalEntry(cur.tracks.smoke, '2026-11-27', 'good', 'Старый черновик', nowMs),
        },
      }),
      nowMs,
      { expectedResetEpoch: saved.meta.resetEpoch },
    );
    assert.equal(staleTrackWrite.status, 'reset_conflict');
    const afterStaleTrackWrite = await loadPersonalSnapshot(nowMs);
    assert.equal(afterStaleTrackWrite.status, 'ready');
    if (afterStaleTrackWrite.status !== 'ready') return;
    assert.deepEqual(afterStaleTrackWrite.snapshot.tracks.smoke.journal, {});

    // Затем удаляем все данные, а старая вкладка всё ещё хранит снимок после удаления направления.
    const staleEpoch = afterStaleTrackWrite.meta.resetEpoch;
    const wiped = await deleteAllPersonalData();
    assert.equal(wiped.status, 'deleted');
    if (wiped.status !== 'deleted') return;
    assert.notEqual(wiped.meta.resetEpoch, staleEpoch);
    assert.equal(fake.stores.get(STORE_NAME)?.get(SNAPSHOT_KEY), undefined);
    assert.deepEqual(fake.stores.get(STORE_NAME)?.get(META_KEY), wiped.meta);

    // Outdated Tab 1 attempts to save using old staleEpoch -> must be rejected as reset_conflict!
    const staleWrite = await mutatePersonalSnapshot(
      (cur) => ({
        ...cur,
        tracks: {
          ...cur.tracks,
          smoke: upsertJournalEntry(cur.tracks.smoke, '2026-11-28', 'good', 'Старая вкладка', nowMs),
        },
      }),
      nowMs,
      { expectedResetEpoch: staleEpoch },
    );
    assert.equal(staleWrite.status, 'reset_conflict');
    // Wiped IndexedDB remains empty (no resurrection!)
    assert.equal(fake.stores.get(STORE_NAME)?.get(SNAPSHOT_KEY), undefined);
  });

  it('merges concurrent edits to different diary dates and detects conflict on the same date', async () => {
    const nowMs = Date.parse('2026-11-28T12:00:00.000Z');
    const fake = createFakeIndexedDb();
    (globalThis as unknown as Record<string, unknown>).window = { indexedDB: fake.indexedDB };

    const init = await loadPersonalSnapshot(nowMs);
    assert.equal(init.status, 'ready');
    if (init.status !== 'ready') return;

    // Tab 2 writes entry for 2026-11-27
    const tab2Write = await mutatePersonalSnapshot(
      (cur) => ({
        ...cur,
        tracks: {
          ...cur.tracks,
          smoke: upsertJournalEntry(cur.tracks.smoke, '2026-11-27', 'good', 'Вкладка 2', nowMs),
        },
      }),
      nowMs,
      {
        expectedResetEpoch: init.meta.resetEpoch,
        isConsistentWithCurrent: (cur) =>
          areJournalEntriesEqual(cur.tracks.smoke.journal['2026-11-27'], undefined),
      },
    );
    assert.equal(tab2Write.status, 'saved');

    // Tab 1 (stale in memory, saw undefined for both 26 and 27) edits DIFFERENT date 2026-11-26 -> merges!
    const tab1DiffDate = await mutatePersonalSnapshot(
      (cur) => ({
        ...cur,
        tracks: {
          ...cur.tracks,
          smoke: upsertJournalEntry(cur.tracks.smoke, '2026-11-26', 'hard', 'Вкладка 1', nowMs),
        },
      }),
      nowMs,
      {
        expectedResetEpoch: init.meta.resetEpoch,
        isConsistentWithCurrent: (cur) =>
          areJournalEntriesEqual(cur.tracks.smoke.journal['2026-11-26'], undefined),
      },
    );
    assert.equal(tab1DiffDate.status, 'saved');
    if (tab1DiffDate.status === 'saved') {
      assert.equal(tab1DiffDate.snapshot.tracks.smoke.journal['2026-11-27']?.note, 'Вкладка 2');
      assert.equal(tab1DiffDate.snapshot.tracks.smoke.journal['2026-11-26']?.note, 'Вкладка 1');
    }

    // Tab 1 (with stale baseEntry=undefined for 2026-11-27) tries to overwrite SAME date 2026-11-27 -> conflict!
    const tab1SameDateConflict = await mutatePersonalSnapshot(
      (cur) => ({
        ...cur,
        tracks: {
          ...cur.tracks,
          smoke: upsertJournalEntry(cur.tracks.smoke, '2026-11-27', 'slip', 'Конфликт', nowMs),
        },
      }),
      nowMs,
      {
        expectedResetEpoch: init.meta.resetEpoch,
        isConsistentWithCurrent: (cur) =>
          areJournalEntriesEqual(cur.tracks.smoke.journal['2026-11-27'], undefined),
      },
    );
    assert.equal(tab1SameDateConflict.status, 'conflict');
    if (tab1SameDateConflict.status === 'conflict') {
      assert.equal(
        tab1SameDateConflict.latestSnapshot.tracks.smoke.journal['2026-11-27']?.note,
        'Вкладка 2',
      );
    }
  });

  it('surfaces specific validation error reason on aborted mutation and checks counter consistency', async () => {
    const nowMs = Date.parse('2026-11-28T12:00:00.000Z');
    const fake = createFakeIndexedDb();
    (globalThis as unknown as Record<string, unknown>).window = { indexedDB: fake.indexedDB };

    const init = await loadPersonalSnapshot(nowMs);
    assert.equal(init.status, 'ready');
    if (init.status !== 'ready') return;

    // Updater throws a specific validation error -> mutatePersonalSnapshot returns exact reason
    const invalidRes = await mutatePersonalSnapshot(
      (cur) => ({
        ...cur,
        tracks: {
          ...cur.tracks,
          smoke: upsertJournalEntry(cur.tracks.smoke, '2099-01-01', 'good', 'test', nowMs),
        },
      }),
      nowMs,
      { expectedResetEpoch: init.meta.resetEpoch },
    );
    assert.equal(invalidRes.status, 'error');
    if (invalidRes.status === 'error') {
      assert.match(invalidRes.reason, /будущую дату/);
    }

    // Tab 2 starts smoke counter; stale Tab 1 tries to start smoke expecting startedAt === null -> conflict
    const tab2Start = await mutatePersonalSnapshot(
      (cur) => ({
        ...cur,
        tracks: {
          ...cur.tracks,
          smoke: {
            ...cur.tracks.smoke,
            counter: { startedAt: '2026-11-25T12:00:00.000Z', cigarettesPerDay: 20, packPriceKopecks: 25000 },
          },
        },
      }),
      nowMs,
      {
        expectedResetEpoch: init.meta.resetEpoch,
        isConsistentWithCurrent: (cur) => cur.tracks.smoke.counter.startedAt === null,
      },
    );
    assert.equal(tab2Start.status, 'saved');

    const staleTab1Start = await mutatePersonalSnapshot(
      (cur) => ({
        ...cur,
        tracks: {
          ...cur.tracks,
          smoke: {
            ...cur.tracks.smoke,
            counter: { startedAt: '2026-11-20T12:00:00.000Z', cigarettesPerDay: 10, packPriceKopecks: 20000 },
          },
        },
      }),
      nowMs,
      {
        expectedResetEpoch: init.meta.resetEpoch,
        isConsistentWithCurrent: (cur) => cur.tracks.smoke.counter.startedAt === null,
      },
    );
    assert.equal(staleTab1Start.status, 'conflict');
  });
});

describe('personal reasons CRUD, independence, export, and deletion (stage 5)', () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      globalThis.window = originalWindow;
    }
  });

  it('rejects stale edits and deletes after a reason shifts to another index', async () => {
    const nowMs = Date.parse('2026-11-28T12:00:00.000Z');
    const snapshot = createEmptySnapshot();
    snapshot.tracks.smoke.reasons = ['А', 'Б'];
    const fake = createFakeIndexedDb({ [SNAPSHOT_KEY]: snapshot });
    (globalThis as unknown as Record<string, unknown>).window = { indexedDB: fake.indexedDB };
    const base = await loadPersonalSnapshot(nowMs);
    assert.equal(base.status, 'ready');
    if (base.status !== 'ready') return;
    const mutateReason = (change: (track: typeof snapshot.tracks.smoke) => typeof snapshot.tracks.smoke) =>
      (cur: typeof snapshot) => ({
        ...cur,
        tracks: { ...cur.tracks, smoke: change(cur.tracks.smoke) },
      });

    const deleteFirst = mutateReason((track) => deletePersonalReason(track, 0));
    const editFirst = mutateReason((track) => updatePersonalReason(track, 0, 'Черновик А'));
    assert.equal((await mutatePersonalSnapshot(deleteFirst, nowMs)).status, 'saved');
    for (const change of [editFirst, deleteFirst]) {
      const result = await mutatePersonalSnapshot(change, nowMs, {
        expectedResetEpoch: base.meta.resetEpoch,
        expectedRevision: base.meta.revision,
        isConsistentWithCurrent: (cur) => areReasonsEqual(cur.tracks.smoke.reasons, base.snapshot.tracks.smoke.reasons),
      });
      assert.equal(result.status, 'conflict');
    }
    assert.deepEqual((fake.stores.get(STORE_NAME)?.get(SNAPSHOT_KEY) as typeof snapshot).tracks.smoke.reasons, ['Б']);
  });

  it('rejects a stale edit when deleting one of two identical reasons leaves the same index and text', async () => {
    const nowMs = Date.parse('2026-11-28T12:00:00.000Z');
    const snapshot = createEmptySnapshot();
    snapshot.tracks.smoke.reasons = ['А', 'А'];
    const fake = createFakeIndexedDb({ [SNAPSHOT_KEY]: snapshot });
    (globalThis as unknown as Record<string, unknown>).window = { indexedDB: fake.indexedDB };
    const base = await loadPersonalSnapshot(nowMs);
    assert.equal(base.status, 'ready');
    if (base.status !== 'ready') return;
    const change = (update: (smoke: typeof snapshot.tracks.smoke) => typeof snapshot.tracks.smoke) =>
      (cur: typeof snapshot) => ({ ...cur, tracks: { ...cur.tracks, smoke: update(cur.tracks.smoke) } });

    assert.equal((await mutatePersonalSnapshot(change((track) => deletePersonalReason(track, 0)), nowMs)).status, 'saved');
    assert.equal((await mutatePersonalSnapshot(change((track) => ({ ...track, reasons: [...track.reasons, 'А'] })), nowMs)).status, 'saved');
    const result = await mutatePersonalSnapshot(change((track) => updatePersonalReason(track, 0, 'Новый текст')), nowMs, {
      expectedResetEpoch: base.meta.resetEpoch,
      expectedRevision: base.meta.revision,
      isConsistentWithCurrent: (cur) => areReasonsEqual(cur.tracks.smoke.reasons, base.snapshot.tracks.smoke.reasons),
    });
    assert.equal(result.status, 'conflict');
    assert.deepEqual((fake.stores.get(STORE_NAME)?.get(SNAPSHOT_KEY) as typeof snapshot).tracks.smoke.reasons, ['А', 'А']);
  });

  it('adds, edits, deletes, and validates personal reasons per track independently', () => {
    const snap = createEmptySnapshot();

    assert.throws(() => addPersonalReason(snap.tracks.smoke, '   '), /Введите текст/);
    assert.throws(() => addPersonalReason(snap.tracks.smoke, 'я'.repeat(81)), /80/);

    let smoke = addPersonalReason(snap.tracks.smoke, '  Дышать свободно  ');
    smoke = addPersonalReason(smoke, 'Спорт по утрам');
    assert.deepEqual(smoke.reasons, ['Дышать свободно', 'Спорт по утрам']);
    assert.deepEqual(snap.tracks.drink.reasons, []);

    assert.throws(() => addPersonalReason(smoke, 'Дышать свободно'), /уже есть/);

    smoke = updatePersonalReason(smoke, 0, '  Дышать легко  ');
    assert.deepEqual(smoke.reasons, ['Дышать легко', 'Спорт по утрам']);
    assert.equal(areReasonsEqual(smoke.reasons, ['Дышать легко', 'Спорт по утрам']), true);

    smoke = deletePersonalReason(smoke, 1);
    assert.deepEqual(smoke.reasons, ['Дышать легко']);

    const drink = addPersonalReason(snap.tracks.drink, 'Ясное утро');
    assert.deepEqual(drink.reasons, ['Ясное утро']);
    assert.deepEqual(smoke.reasons, ['Дышать легко']);
  });

  it('includes reasons in export and clears them on track delete and full wipe', async () => {
    const nowMs = Date.parse('2026-11-28T12:00:00.000Z');
    const fake = createFakeIndexedDb();
    (globalThis as unknown as Record<string, unknown>).window = { indexedDB: fake.indexedDB };

    const init = await loadPersonalSnapshot(nowMs);
    assert.equal(init.status, 'ready');
    if (init.status !== 'ready') return;

    const saved = await mutatePersonalSnapshot(
      (cur) => ({
        ...cur,
        tracks: {
          smoke: addPersonalReason(cur.tracks.smoke, 'Дышать легче'),
          drink: addPersonalReason(cur.tracks.drink, 'Светлая голова'),
        },
      }),
      nowMs,
      { expectedResetEpoch: init.meta.resetEpoch },
    );
    assert.equal(saved.status, 'saved');
    if (saved.status !== 'saved') return;

    const exported = buildExportPayload(saved.snapshot, nowMs);
    assert.deepEqual(exported.tracks.smoke.reasons, ['Дышать легче']);
    assert.deepEqual(exported.tracks.drink.reasons, ['Светлая голова']);

    const clearedSmoke = await deleteTrackPersonalData('smoke', saved.meta.resetEpoch, nowMs);
    assert.equal(clearedSmoke.status, 'saved');
    if (clearedSmoke.status === 'saved') {
      assert.deepEqual(clearedSmoke.snapshot.tracks.smoke.reasons, []);
      assert.deepEqual(clearedSmoke.snapshot.tracks.drink.reasons, ['Светлая голова']);
    }

    const wiped = await deleteAllPersonalData();
    assert.equal(wiped.status, 'deleted');
    if (wiped.status === 'deleted') {
      assert.deepEqual(wiped.snapshot.tracks.drink.reasons, []);
    }
  });
});

describe('late IndexedDB transaction abort', () => {
  const originalWindow = globalThis.window;
  afterEach(() => {
    if (originalWindow === undefined) delete (globalThis as Record<string, unknown>).window;
    else globalThis.window = originalWindow;
  });
  it('does not expose raw browser exceptions', async () => {
    for (const name of ['QuotaExceededError', 'SecurityError', 'UnknownError']) {
      const fake = createFakeIndexedDb({}, new DOMException('raw internal message', name));
      (globalThis as unknown as Record<string, unknown>).window = { indexedDB: fake.indexedDB };
      const result = await mutatePersonalSnapshot((cur) => cur);
      assert.equal(result.status, 'error');
      if (result.status === 'error') assert.doesNotMatch(result.reason, /raw internal message|QuotaExceededError|SecurityError|UnknownError/);
    }
  });
  it('never reports a saved journal or deletion after a transaction abort', async () => {
    const before = createEmptySnapshot();
    const meta = { resetEpoch: 'epoch-test', revision: 3 };
    const fake = createFakeIndexedDb({ [SNAPSHOT_KEY]: before, [META_KEY]: meta }, undefined, true);
    (globalThis as unknown as Record<string, unknown>).window = { indexedDB: fake.indexedDB };
    const now = Date.parse('2026-11-28T12:00:00Z');
    const result = await mutatePersonalSnapshot((cur) => ({
      ...cur,
      tracks: { ...cur.tracks, smoke: upsertJournalEntry(cur.tracks.smoke, '2026-11-27', 'good', 'unsaved', now) },
    }), now);
    assert.equal(result.status, 'error');
    assert.deepEqual(fake.stores.get(STORE_NAME)?.get(SNAPSHOT_KEY), before);
    assert.deepEqual(fake.stores.get(STORE_NAME)?.get(META_KEY), meta);
    assert.equal((await deleteAllPersonalData()).status, 'error');
    assert.deepEqual(fake.stores.get(STORE_NAME)?.get(SNAPSHOT_KEY), before);
  });
});
