import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_DEMO_INPUT,
  ORBIT_CIRCUMFERENCE,
  calculateDemoProgress,
  normalizeDemoInput,
  pluralizeDays,
} from './demo.ts';

describe('pluralizeDays', () => {
  it('handles Russian singular, paucal, and plural forms including teens and zero', () => {
    assert.equal(pluralizeDays(0), 'дней');
    assert.equal(pluralizeDays(1), 'день');
    assert.equal(pluralizeDays(2), 'дня');
    assert.equal(pluralizeDays(4), 'дня');
    assert.equal(pluralizeDays(5), 'дней');
    assert.equal(pluralizeDays(11), 'дней');
    assert.equal(pluralizeDays(12), 'дней');
    assert.equal(pluralizeDays(14), 'дней');
    assert.equal(pluralizeDays(21), 'день');
    assert.equal(pluralizeDays(22), 'дня');
    assert.equal(pluralizeDays(100), 'дней');
    assert.equal(pluralizeDays(101), 'день');
    assert.equal(pluralizeDays(104), 'дня');
    assert.equal(pluralizeDays(111), 'дней');
    assert.equal(pluralizeDays(365), 'дней');
    assert.equal(pluralizeDays(401), 'день');
    assert.equal(pluralizeDays(411), 'дней');
    assert.equal(pluralizeDays(730), 'дней');
  });
});

describe('normalizeDemoInput', () => {
  it('clamps out-of-range, negative, and non-finite inputs', () => {
    const normalized = normalizeDemoInput({
      track: 'smoke',
      days: 999,
      cigsPerDay: -10,
      packPriceRub: Number.NaN,
      weeklySpendRub: Number.POSITIVE_INFINITY,
    });
    assert.deepEqual(normalized, {
      track: 'smoke',
      days: 365,
      cigsPerDay: 0,
      packPriceRub: 0,
      weeklySpendRub: 0,
    });
  });

  it('rounds fractional days and cigarettes per day', () => {
    const normalized = normalizeDemoInput({
      track: 'drink',
      days: 14.6,
      cigsPerDay: 19.4,
      packPriceRub: 250,
      weeklySpendRub: 2100,
    });
    assert.equal(normalized.days, 15);
    assert.equal(normalized.cigsPerDay, 19);
  });
});

describe('calculateDemoProgress', () => {
  it('matches default D2 smoke example (14 days, 20 cigs/day, 250 RUB)', () => {
    const res = calculateDemoProgress(DEFAULT_DEMO_INPUT);
    assert.equal(res.days, 14);
    assert.equal(res.daysWord, 'дней');
    assert.equal(res.trackSub, 'без сигарет');
    assert.equal(res.savedRub, 3500);
    assert.equal(res.avoidedCount, 280);
    assert.equal(res.nextMilestone?.days, 30);
    assert.equal(res.remainingToNext, 16);
    assert.equal(res.unlockedCount, 4);
    assert.equal(res.milestones[3].reached, true);
    assert.equal(res.milestones[4].isNext, true);
    assert.equal(res.nextLineText, 'До отметки «Месяц» — 16 дней');
  });

  it('calculates drink savings by weekly spend divided by 7', () => {
    const res = calculateDemoProgress({
      ...DEFAULT_DEMO_INPUT,
      track: 'drink',
      days: 14,
      weeklySpendRub: 2100,
    });
    assert.equal(res.trackSub, 'без алкоголя');
    assert.equal(res.savedRub, 4200);
    assert.equal(res.avoidedCount, 0);
  });

  it('handles zero days and zero expenses cleanly', () => {
    const res = calculateDemoProgress({
      track: 'smoke',
      days: 0,
      cigsPerDay: 0,
      packPriceRub: 0,
      weeklySpendRub: 0,
    });
    assert.equal(res.days, 0);
    assert.equal(res.savedRub, 0);
    assert.equal(res.avoidedCount, 0);
    assert.equal(res.nextMilestone?.days, 1);
    assert.equal(res.remainingToNext, 1);
    assert.equal(res.ringRatio, 0);
    assert.equal(res.ringDashOffset, ORBIT_CIRCUMFERENCE);
    assert.equal(res.ringMarkerDeg, -90);
    assert.equal(res.unlockedCount, 0);
    assert.equal(res.milestones[0].isNext, true);
    assert.equal(res.nextLineText, 'До отметки «Первые сутки» — 1 день');
  });

  it('handles max 365 days with full ring and all milestones unlocked', () => {
    const res = calculateDemoProgress({
      ...DEFAULT_DEMO_INPUT,
      days: 365,
    });
    assert.equal(res.days, 365);
    assert.equal(res.nextMilestone, null);
    assert.equal(res.remainingToNext, 0);
    assert.equal(res.ringRatio, 1);
    assert.equal(res.ringDashOffset, 0);
    assert.equal(res.ringMarkerDeg, 270);
    assert.equal(res.unlockedCount, 8);
    assert.ok(res.milestones.every((m) => m.reached && !m.isNext));
    assert.equal(res.nextLineText, 'Год и дальше. Это ваш путь.');
    assert.equal(ORBIT_CIRCUMFERENCE > 600, true);
  });

  it('keeps unrounded precision before display rounding', () => {
    const res = calculateDemoProgress({
      track: 'drink',
      days: 1,
      cigsPerDay: 20,
      packPriceRub: 250,
      weeklySpendRub: 1000,
    });
    assert.ok(Math.abs(res.savedRub - 1000 / 7) < 1e-9);
    assert.equal(res.savedFormatted, '143 ₽');
  });

  it('formats smoke default savings and avoided pieces', () => {
    const res = calculateDemoProgress(DEFAULT_DEMO_INPUT);
    assert.equal(res.savedFormatted, '3\u00a0500 ₽');
    assert.equal(res.avoidedFormatted, '280 шт.');
  });
});
