import assert from 'node:assert/strict';
import test from 'node:test';
import { landingPageForPath, languageForPath, normalizeRoutePath } from '../i18n/paths.ts';

test('normalizes direct index.html paths to canonical route paths', () => {
  assert.equal(normalizeRoutePath('/index.html'), '/');
  assert.equal(normalizeRoutePath('/en/index.html'), '/en/');
  assert.equal(normalizeRoutePath('/en/quit-smoking/index.html'), '/en/quit-smoking/');
  assert.equal(normalizeRoutePath('/en/android/index.html'), '/en/android/');
  assert.equal(normalizeRoutePath('/ne-kuryu/index.html'), '/ne-kuryu/');
  assert.equal(normalizeRoutePath('/android/index.html'), '/android/');
  assert.equal(normalizeRoutePath('/ne-pyu/index.html?foo=bar#faq'), '/ne-pyu/');
});

test('resolves language and landing page for all routes including index.html', () => {
  assert.equal(languageForPath('/en/quit-smoking/index.html'), 'en');
  assert.equal(landingPageForPath('/en/quit-smoking/index.html'), 'smoke');
  assert.equal(languageForPath('/en/sober-day-counter/index.html'), 'en');
  assert.equal(landingPageForPath('/en/sober-day-counter/index.html'), 'drink');
  assert.equal(languageForPath('/en/craving-support/index.html'), 'en');
  assert.equal(landingPageForPath('/en/craving-support/index.html'), 'tyaga');
  assert.equal(languageForPath('/en/android/index.html'), 'en');
  assert.equal(landingPageForPath('/en/android/index.html'), 'android');

  assert.equal(languageForPath('/ne-kuryu/index.html'), 'ru');
  assert.equal(landingPageForPath('/ne-kuryu/index.html'), 'smoke');
  assert.equal(languageForPath('/ne-pyu/index.html'), 'ru');
  assert.equal(landingPageForPath('/ne-pyu/index.html'), 'drink');
  assert.equal(languageForPath('/tyaga/index.html'), 'ru');
  assert.equal(landingPageForPath('/tyaga/index.html'), 'tyaga');
  assert.equal(languageForPath('/android/index.html'), 'ru');
  assert.equal(landingPageForPath('/android/index.html'), 'android');

  assert.equal(landingPageForPath('/index.html'), undefined);
  assert.equal(landingPageForPath('/en/index.html'), undefined);
});
