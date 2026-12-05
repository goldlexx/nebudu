import assert from 'node:assert/strict';
import test from 'node:test';
import { createFormatters, format } from '../i18n/format.ts';
import { createTranslator, getCurrentLanguage, getMessage, t } from '../i18n/locale.ts';

test('defaults to Russian and falls back for missing, empty or malformed translations', () => {
  const { translate } = createTranslator({
    'navigation.counter': '',
    'WorkspaceSection.calendarDateLabel': '{date}: {unknown}',
  }, 'en-GB');
  assert.equal(getCurrentLanguage(), 'ru');
  assert.equal(translate('navigation.counter'), 'Счётчик');
  assert.equal(translate('navigation.diary'), 'Дневник');
  assert.equal(translate('WorkspaceSection.calendarDateLabel', { date: '1 мая', state: 'Спокойно' }), '1 мая, Спокойно');
  assert.equal(getMessage('missing.key'), undefined);
  assert.equal(getMessage('toString'), undefined);
});

test('interpolates named parameters, including reordered content, as values', () => {
  const { parts } = createTranslator({ 'static.home': 'Home', 'format.days': '{daysWord}, {days}' }, 'en-GB');
  const emphasis = { type: 'strong' };
  assert.deepEqual(parts('format.days', { days: 2, daysWord: emphasis }), ['', emphasis, ', ', '2', '']);
  assert.equal(t('PersonalReasons.draft', { reason: '<b>{reason}</b>' }), 'Черновик для причины «<b>{reason}</b>»');
});

test('preserves Russian formatting and supports regional formats and currencies without conversion', () => {
  assert.equal(format.money(1499.5), '1\u00a0500 ₽');
  assert.equal(format.elapsed(22, format.daysWord(22), 6, 3), '22 дня · 6 ч 3 мин');
  assert.equal(format.timer(60.9), '01:00');
  const en = createFormatters('en-GB', { 'format.dayOne': 'day', 'format.dayOther': 'days' });
  assert.equal(en.money(1499.5, 'GBP'), '£1,500');
  assert.equal(en.daysWord(21), 'days');
  assert.equal(createFormatters('en-GB', {}).daysWord(2), 'дня');
  assert.equal(en.date(new Date('2025-08-03T11:20:00Z'), {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }), '3 August 2025');
});
