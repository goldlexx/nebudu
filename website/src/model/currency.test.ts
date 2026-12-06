
import assert from 'node:assert/strict';
import test from 'node:test';
import { createFormatters, format } from '../i18n/format.ts';
import { getDictionary, getLocale } from '../i18n/locale.ts';
import { CURRENCIES, expenseLimits } from './currency.ts';
import { calculateDemoProgress, DEFAULT_DEMO_INPUT, normalizeDemoInput } from './demo.ts';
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
  const input = { ...DEFAULT_DEMO_INPUT, packPriceRub: 20 };
  const rub = calculateDemoProgress(input);
  const usd = calculateDemoProgress({ ...input, currency: 'USD' });
  assert.equal(usd.savedRub, rub.savedRub);
  assert.equal(usd.savedFormatted, format.money(rub.savedRub, 'USD'));
});

test('all currencies have separate limits for demo and personal expenses', () => {
  for (const currency of CURRENCIES) {
    const demo = expenseLimits(currency, 'demo');
    const personal = expenseLimits(currency, 'personal');
    assert.ok(personal.pack > demo.pack && personal.weekly > demo.weekly, currency);
    const normalized = normalizeDemoInput({
      ...DEFAULT_DEMO_INPUT, currency, cigsPerDay: 151, packPriceRub: 10000, weeklySpendRub: 200000,
    });
    assert.equal(normalized.cigsPerDay, 150);
    assert.equal(normalizeDemoInput({ ...DEFAULT_DEMO_INPUT, currency, cigsPerDay: 150 }).cigsPerDay, 150);
    assert.equal(normalized.packPriceRub, demo.pack);
    assert.equal(normalized.weeklySpendRub, demo.weekly);
    for (const max of [personal.pack, personal.weekly]) {
      assert.deepEqual(parseOptionalRublesToKopecks(String(max), max, currency), { ok: true, value: max * 100 });
      assert.equal(parseOptionalRublesToKopecks(String(max + 0.01), max, currency).ok, false);
    }
  }
  assert.equal(parseOptionalRublesToKopecks('9999', expenseLimits('USD', 'personal').pack, 'USD').ok, false);
});

test('a saved expense above the new limit remains valid at its original amount', () => {
  const max = expenseLimits('USD', 'personal').pack;
  assert.deepEqual(parseOptionalRublesToKopecks('9999.50', max, 'USD', 999950), { ok: true, value: 999950 });
  assert.equal(parseOptionalRublesToKopecks('9999.49', max, 'USD', 999950).ok, false);
  const snapshot = createEmptySnapshot();
  snapshot.tracks.smoke.counter = {
    startedAt: '2026-01-01T10:00:00.000Z', cigarettesPerDay: 120, packPriceKopecks: null,
    foreignExpense: { currency: 'USD', hundredths: 999950 },
  };
  assert.equal(validateSnapshot(snapshot).ok, true);
});

test('all supported currencies use distinct compact identifiers in each language', () => {
  for (const language of ['ru', 'en'] as const) {
    const formatter = createFormatters(getLocale(language), getDictionary(language));
    const amounts = CURRENCIES.map((currency) => formatter.money(1234567, currency));
    assert.equal(new Set(amounts).size, CURRENCIES.length);
    assert.equal(amounts[0].includes('$') && !amounts[0].includes('USD') && !amounts[0].includes('US$'), true);
    assert.ok(amounts.every((amount) => amount.replace(/\D/g, '') === '1234567' && amount.length <= 14));
  }
});


test('personal counter accepts 150 historical cigarettes daily and rejects 151', () => {
  const snapshot = createEmptySnapshot();
  snapshot.tracks.smoke.counter = {
    startedAt: '2026-01-01T10:00:00.000Z', cigarettesPerDay: 150, packPriceKopecks: 25000,
  };
  assert.equal(validateSnapshot(snapshot).ok, true);
  snapshot.tracks.smoke.counter.cigarettesPerDay = 151;
  assert.equal(validateSnapshot(snapshot).ok, false);
});
