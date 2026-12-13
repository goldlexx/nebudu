import assert from 'node:assert/strict';
import test from 'node:test';
import { en } from '../i18n/locales/en/messages.ts';
import { ru } from '../i18n/locales/ru/messages.ts';
import { createFormatters } from '../i18n/format.ts';
import { alternateLanguage, languageForPath, localeHref } from '../i18n/paths.ts';

test('English is complete, keeps all placeholders and only retains official Russian names', () => {
  const tokens = (value: string) => value.match(/\{\w+\}/g)?.sort() ?? [];
  assert.deepEqual(Object.keys(en).sort(), Object.keys(ru).sort());
  for (const key of Object.keys(ru) as (keyof typeof ru)[]) {
    const english = en[key];
    assert.ok(english.trim(), key);
    assert.deepEqual(tokens(english), tokens(ru[key]), key);
    assert.doesNotMatch(english.replace(/Не буду\.|НЕ КУРЮ|НЕ ПЬЮ|небуду\.рф|Русский/g, ''), /\p{Script=Cyrillic}/u, key);
  }
});

test('English plural forms and regional formatting use RUB without converting amounts', () => {
  const format = createFormatters('en-GB', en);
  for (const n of [0, 2, 3, 5, 11, 21, 100, 365]) assert.equal(format.daysWord(n), 'days');
  assert.equal(format.daysWord(1), 'day');
  assert.equal(format.elapsed(1, format.daysWord(1), 2, 3), '1 day · 2 h 3 min');
  assert.equal(format.timer(300), '05:00');
  assert.equal(format.number(1500), '1,500');
  const amount = new Intl.NumberFormat('en-GB', {
    style: 'currency', currency: 'RUB', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0,
  }).format(1500);
  assert.equal(format.money(1499.5), amount);
  assert.equal(format.date(new Date('2026-12-05T13:34:00Z'), {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
  }), '5 December 2026 at 13:34');
});

test('language follows the directory and switching preserves home and policy anchors', () => {
  for (const path of ['/', '/privacy/', '/english/', '/enough/']) assert.equal(languageForPath(path), 'ru');
  for (const path of ['/en', '/en/', '/en/privacy/']) assert.equal(languageForPath(path), 'en');
  for (const fragment of ['#faq', '#workspace', '#workspace/diary', '#workspace/achievements', '#workspace/settings']) {
    assert.equal(localeHref(alternateLanguage('ru'), 'home', fragment), '/en/' + fragment);
    assert.equal(localeHref(alternateLanguage('en'), 'home', fragment), '/' + fragment);
  }
  assert.equal(localeHref('en', 'privacy', '#analytics'), '/en/privacy/#analytics');
});

test('English pieces pluralize cigarettes and emergency copy includes regional numbers', () => {
  const enFmt = createFormatters('en-GB', en);
  assert.equal(enFmt.pieces(0), '0 cigarettes');
  assert.equal(enFmt.pieces(1), '1 cigarette');
  assert.equal(enFmt.pieces(2), '2 cigarettes');
  assert.equal(enFmt.pieces(280), '280 cigarettes');

  const ruFmt = createFormatters('ru-RU', ru);
  assert.equal(ruFmt.pieces(1), '1 шт.');
  assert.equal(ruFmt.pieces(280), '280 шт.');

  for (const [key, value] of Object.entries(en)) {
    if (value.includes('112')) {
      assert.match(value, /EU — 112/, `Bare 112 without EU region in ${key}`);
      assert.match(value, /US — 911/, `Missing US — 911 alongside 112 in ${key}`);
    }
  }
});

test('English terminology glossary is consistent across UI keys', () => {
  assert.equal(en['HeroSection.start'], 'Start tracking');
  assert.equal(en['FaqSection.title'] + en['FaqSection.questions'], 'Frequently asked questions');
  assert.equal(en['SosDialog.startTimer'], 'Start 5-minute timer');
  assert.equal(en['AndroidSection.savings'], 'Estimated savings');
  assert.equal(en['AndroidPage.androidInternet'], 'Works offline');
  assert.equal(en['Footer.smokeTracker'], 'Smoke-free tracker');
  assert.equal(en['Footer.drinkTracker'], 'Alcohol-free tracker');
  assert.equal(en['Footer.cravingHelp'], 'Craving support');
  assert.equal(en['Header.android'], 'Android app');
  assert.equal(en['MobileDock.progress'], 'My progress');
  assert.equal(en['Header.workspace'], 'Personal space');
  assert.equal(en['Header.sos'], 'Craving now');
});
