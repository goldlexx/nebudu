import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMetrica, metricaConsentKey, metricaSessionDenialKey } from '../metrica.ts';

function fixture(referrer = '', values = new Map<string, string>(), session = new Map<string, string>(), failures = { set: false, remove: false }) {
  const location = new URL('https://xn--90agb5a6ab.xn--p1ai/');
  const scripts: Array<{ onload?: () => void; remove(): void }> = [];
  const commands: unknown[][] = [];
  const metrica = createMetrica(12345, {
    location,
    get localStorage() {
      return {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => { if (failures.set) throw new Error('blocked'); values.set(key, value); },
        removeItem: (key: string) => { if (failures.remove) throw new Error('blocked'); values.delete(key); },
      };
    },
    sessionStorage: {
      getItem: (key: string) => session.get(key) ?? null,
      setItem: (key: string, value: string) => { session.set(key, value); },
      removeItem: (key: string) => { session.delete(key); },
    },
    ym: (...args: unknown[]) => { commands.push(args); },
  }, {
    referrer,
    createElement: () => ({ remove() {} }) as HTMLScriptElement,
    head: { append: (script) => { scripts.push(script as typeof scripts[number]); } },
  });
  return { metrica, location, scripts, commands, values };
}

test('requires permission and never inserts two copies of the SDK', () => {
  const { metrica, scripts, commands } = fixture();
  metrica.sync();
  metrica.setConsent('denied');
  assert.equal(scripts.length, 0);
  metrica.setConsent('allowed');
  metrica.sync();
  assert.equal(scripts.length, 1);
  assert.deepEqual(commands, []);
  scripts[0].onload?.();
  assert.deepEqual(commands[0], [12345, 'init', {
    defer: true, trackHash: false, trackLinks: false, clickmap: false, webvisor: false,
    ecommerce: false, accurateTrackBounce: false, sendTitle: false, disableYtm: true,
  }]);
  assert.deepEqual(commands[1], [12345, 'hit', 'https://xn--90agb5a6ab.xn--p1ai/', { referer: '' }]);
  metrica.setConsent('denied');
  metrica.goal('faq_open');
  assert.deepEqual(commands.at(-1), [12345, 'destruct']);
  metrica.setConsent('allowed');
  assert.equal(scripts.length, 1);
});

test('keeps late SDK loads, private routes, query strings and arbitrary goals out of analytics', () => {
  const { metrica, location, scripts, commands, values } = fixture();
  values.set(metricaConsentKey, 'allowed');
  location.hash = '#workspace/diary';
  metrica.sync();
  assert.equal(scripts.length, 0);
  location.hash = '';
  metrica.sync();
  location.hash = '#workspace/settings';
  scripts[0].onload?.();
  assert.deepEqual(commands, []);
  location.hash = '';
  location.search = '?note=private&track=drink';
  metrica.sync();
  assert.deepEqual(commands, []);
  location.search = '';
  metrica.sync();
  metrica.goal('faq_open');
  metrica.goal('private note');
  location.hash = '#workspace/diary';
  metrica.goal('telegram_open');
  metrica.sync();
  assert.deepEqual(commands.slice(2), [[12345, 'reachGoal', 'faq_open'], [12345, 'destruct']]);
});

test('allows #direction-drink hash and new product goals while blocking #workspace', () => {
  const { metrica, location, scripts, commands, values } = fixture();
  values.set(metricaConsentKey, 'allowed');
  location.hash = '#direction-drink';
  metrica.sync();
  assert.equal(scripts.length, 1);
  scripts[0].onload?.();
  for (const goal of ['telegram_open', 'calculator_use', 'sos_open', 'rustore_open', 'start_on_site']) {
    metrica.goal(goal);
  }
  const reached = commands.filter((c) => c[1] === 'reachGoal').map((c) => c[2]);
  assert.deepEqual(reached, ['telegram_open', 'calculator_use', 'sos_open', 'rustore_open', 'start_on_site']);
  location.hash = '#workspace';
  metrica.sync();
  assert.deepEqual(commands.at(-1), [12345, 'destruct']);
});

test('allows RU SEO landing routes with consent and excludes private routes', () => {
  for (const pathname of ['/ne-kuryu/', '/ne-pyu/', '/tyaga/', '/android/']) {
    const { metrica, location, scripts, commands } = fixture('https://ya.ru/search/?text=test');
    location.pathname = pathname;
    metrica.setConsent('allowed');
    assert.equal(scripts.length, 1);
    scripts[0].onload?.();
    assert.deepEqual(commands.at(-1), [12345, 'hit', `https://xn--90agb5a6ab.xn--p1ai${pathname}`, { referer: 'https://ya.ru/' }]);
    location.hash = '#workspace';
    metrica.sync();
    assert.deepEqual(commands.at(-1), [12345, 'destruct']);
  }
});

test('English analytics uses the localized canonical URL after consent and excludes private routes', () => {
  const { metrica, location, scripts, commands } = fixture();
  location.pathname = '/en/';
  metrica.sync();
  assert.equal(scripts.length, 0);
  metrica.setConsent('allowed');
  assert.equal(scripts.length, 1);
  scripts[0].onload?.();
  assert.deepEqual(commands.at(-1), [12345, 'hit', 'https://xn--90agb5a6ab.xn--p1ai/en/', { referer: '' }]);
  location.hash = '#workspace/diary';
  metrica.goal('faq_open');
  metrica.sync();
  assert.deepEqual(commands.at(-1), [12345, 'destruct']);
  const length = commands.length;
  location.pathname = '/en/privacy/';
  location.hash = '#analytics';
  metrica.sync();
  assert.equal(commands.length, length);
});

test('retains the incoming search engine origin without forwarding its query, path or credentials', () => {
  for (const host of ['www.google.com', 'yandex.ru', 'ya.ru', 'www.bing.com']) {
    const { metrica, scripts, commands } = fixture('https://' + host + '/search?q=private#fragment');
    metrica.setConsent('allowed');
    scripts[0].onload?.();
    assert.deepEqual(commands.at(-1), [12345, 'hit', 'https://xn--90agb5a6ab.xn--p1ai/', { referer: 'https://' + host + '/' }]);
  }
});

test('accepts standard campaign labels, strips known click IDs like ysclid, and does not repeat the same page hit', () => {
  const { metrica, location, scripts, commands } = fixture();
  location.search = '?utm_source=yandex&utm_medium=organic&ysclid=m4abc123_xyz';
  metrica.sync();
  assert.equal(scripts.length, 0);
  metrica.setConsent('allowed');
  scripts[0].onload?.();
  assert.deepEqual(
    commands.at(-1),
    [12345, 'hit', 'https://xn--90agb5a6ab.xn--p1ai/?utm_source=yandex&utm_medium=organic', { referer: '' }],
  );
  metrica.sync();
  location.hash = '#workspace/diary';
  metrica.sync();
  metrica.goal('faq_open');
  location.hash = '';
  metrica.sync();
  assert.equal(commands.filter((command) => command[1] === 'hit').length, 1);
  assert.equal(commands.filter((command) => command[1] === 'reachGoal').length, 0);
  metrica.setConsent('denied');
  assert.deepEqual(commands.at(-1), [12345, 'destruct']);
});

test('accepts bare ysclid/yclid/gclid and strips them from hit URL', () => {
  for (const search of ['?ysclid=l8x912345', '?yclid=999111&gclid=Cj0KCQiA']) {
    const { metrica, location, scripts, commands } = fixture('https://yandex.ru/');
    location.search = search;
    metrica.setConsent('allowed');
    scripts[0].onload?.();
    assert.deepEqual(
      commands.at(-1),
      [12345, 'hit', 'https://xn--90agb5a6ab.xn--p1ai/', { referer: 'https://yandex.ru/' }],
    );
  }
});

test('does not load analytics on arbitrary, duplicate or unsafe campaign parameters', () => {
  for (const search of [
    '?utm_source=telegram&note=private',
    '?utm_source=a&utm_source=b',
    '?utm_source=person%40example.com',
    '?utm_source=https%3A%2F%2Fexample.com',
    '?utm_source=' + 'a'.repeat(81),
    '?ysclid=bad%20value',
  ]) {
    const { metrica, location, scripts, commands } = fixture();
    location.search = search;
    metrica.setConsent('allowed');
    assert.equal(scripts.length, 0, search);
    assert.deepEqual(commands, []);
  }
});

test('withdrawal removes stale permission when storing refusal fails', () => {
  const values = new Map([[metricaConsentKey, 'allowed']]);
  const old = fixture('', values, new Map(), { set: true, remove: false });
  old.metrica.sync();
  old.scripts[0].onload?.();
  old.metrica.setConsent('denied');
  assert.equal(values.has(metricaConsentKey), false);
  assert.deepEqual(old.commands.at(-1), [12345, 'destruct']);
  const fresh = fixture('', values);
  fresh.metrica.sync();
  assert.equal(fresh.scripts.length, 0);
});
test('blocked persistent storage falls back to tab refusal and warns across reload', () => {
  const values = new Map([[metricaConsentKey, 'allowed']]);
  const session = new Map<string, string>();
  const old = fixture('', values, session, { set: true, remove: true });
  assert.equal(old.metrica.setConsent('denied'), 'denied');
  assert.equal(old.metrica.hasStorageWarning(), true);
  assert.equal(session.get(metricaSessionDenialKey), 'denied');
  const fresh = fixture('', values, session);
  fresh.metrica.sync();
  assert.equal(fresh.scripts.length, 0);
  assert.equal(fresh.metrica.hasStorageWarning(), true);
  fresh.metrica.setConsent('denied');
  assert.equal(fresh.metrica.hasStorageWarning(), false);
  assert.equal(values.get(metricaConsentKey), 'denied');
});
