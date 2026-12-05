
import assert from 'node:assert/strict';
import test from 'node:test';
import { format } from '../i18n/format.ts';
import { calculateDemoProgress, DEFAULT_DEMO_INPUT } from './demo.ts';
import {
  buildExportPayload, computePersonalProgress, createEmptySnapshot, getCounterExpense,
  migrateAndValidateSnapshot, parseOptionalRublesToKopecks, validateSnapshot,
} from './personal.ts';

test('legacy expenses keep their rouble amounts and original JSON v1 fields', () => {
  const snapshot = createEmptySnapshot();
  snapshot.tracks.smoke.counter = {
    startedAt: '2026-01-01T10:00:00.000Z', cigarettesPerDay: 20, packPriceKopecks: 25025,
  };
  const migrated = migrateAndValidateSnapshot(snapshot);
  assert.ok(migrated.ok);
  assert.equal(migrated.migrated, false);
  assert.deepEqual(migrated.snapshot, snapshot);
  assert.deepEqual(getCounterExpense(migrated.snapshot.tracks.smoke.counter), { currency: 'RUB', hundredths: 25025 });
});

test('foreign expenses retain currency after validation and export without appearing as roubles to older readers', () => {
  const snapshot = createEmptySnapshot();
  const startedAt = '2026-01-01T10:00:00.000Z';
  snapshot.tracks.smoke.counter = {
    startedAt, cigarettesPerDay: 20, packPriceKopecks: null,
    foreignExpense: { currency: 'EUR', hundredths: 825 },
  };
  snapshot.tracks.drink.counter = {
    startedAt, weeklySpendKopecks: null, foreignExpense: { currency: 'GBP', hundredths: 7000 },
  };
  const nowMs = Date.parse('2026-01-15T10:00:00.000Z');
  const exported = JSON.parse(JSON.stringify(buildExportPayload(snapshot, nowMs)));
  const loaded = validateSnapshot(exported);
  assert.ok(loaded.ok);
  assert.deepEqual(loaded.snapshot, snapshot);
  assert.equal(exported.schemaVersion, 1);
  assert.equal(exported.tracks.smoke.counter.packPriceKopecks, null);
  assert.equal(exported.tracks.drink.counter.weeklySpendKopecks, null);
  const smoke = computePersonalProgress('smoke', loaded.snapshot.tracks.smoke, nowMs);
  const drink = computePersonalProgress('drink', loaded.snapshot.tracks.drink, nowMs);
  assert.equal(smoke.savedFormatted, format.money(115.5, 'EUR'));
  assert.equal(smoke.avoidedCount, 280);
  assert.equal(drink.savedFormatted, format.money(140, 'GBP'));
  assert.deepEqual(parseOptionalRublesToKopecks('8,25', 100, 'EUR'), { ok: true, value: 825 });
});

test('invalid currencies, ambiguous legacy amounts and out-of-range amounts are rejected', () => {
  const snapshot = createEmptySnapshot();
  const counter = snapshot.tracks.drink.counter;
  for (const foreignExpense of [
    { currency: 'XYZ', hundredths: 100 },
    { currency: 'RUB', hundredths: 100 },
    { currency: 'USD', hundredths: -1 },
    { currency: 'EUR', hundredths: 20000001 },
  ]) {
    assert.equal(validateSnapshot({
      ...snapshot,
      tracks: { ...snapshot.tracks, drink: { ...snapshot.tracks.drink, counter: { ...counter, foreignExpense } } },
    }).ok, false);
  }
  counter.foreignExpense = { currency: 'USD', hundredths: 0 };
  assert.equal(validateSnapshot(snapshot).ok, true);
  counter.weeklySpendKopecks = 100;
  assert.equal(validateSnapshot(snapshot).ok, false);
});

test('demo currency changes the format of the estimate without applying an exchange rate', () => {
  const rub = calculateDemoProgress(DEFAULT_DEMO_INPUT);
  const usd = calculateDemoProgress({ ...DEFAULT_DEMO_INPUT, currency: 'USD' });
  assert.equal(usd.savedRub, rub.savedRub);
  assert.equal(usd.savedFormatted, format.money(rub.savedRub, 'USD'));
});
