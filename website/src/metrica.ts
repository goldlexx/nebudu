import { publicAnalyticsPaths, siteOrigin } from './i18n/paths.ts';

export const metricaConsentKey = 'nebudu.analytics-consent.v1';
export const metricaSessionDenialKey = 'nebudu.analytics-denial.v1';
const publicPaths = new Set<string>(publicAnalyticsPaths);
const publicHashes = new Set([
  '',
  '#top',
  '#tracker',
  '#directions',
  '#direction-drink',
  '#support',
  '#recovery',
  '#android',
  '#faq',
  '#analytics-settings',
]);
const campaignKeys = new Set(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']);
const clickIdKeys = new Set(['ysclid', 'yclid', 'gclid', 'fbclid', 'etext']);
const campaignLabel = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}$/;
const clickIdValue = /^[a-zA-Z0-9_.-]{1,128}$/;
const publicGoals = new Set([
  'start_on_site',
  'telegram_open',
  'faq_open',
  'recovery_expand',
  'calculator_use',
  'sos_open',
  'rustore_open',
]);

type Consent = 'allowed' | 'denied';
type CounterCommand = (id: number, method: string, ...args: unknown[]) => void;
type CounterStub = CounterCommand & { a: IArguments[]; l: number };
type CounterWindow = {
  location: Pick<Location, 'origin' | 'pathname' | 'search' | 'hash'>;
  localStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  sessionStorage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  ym?: CounterCommand;
};
type CounterDocument = {
  referrer: string;
  createElement(tag: 'script'): HTMLScriptElement;
  head: Pick<HTMLElement, 'append'>;
};

// Accept conventional campaign labels and strip known search/ad click IDs
// without forwarding click-ID tokens. Unknown parameters still disable analytics.
function campaignQuery(search: string): string | null {
  const clean = new URLSearchParams();
  for (const [key, value] of new URLSearchParams(search)) {
    if (clickIdKeys.has(key)) {
      if (!clickIdValue.test(value)) return null;
      continue;
    }
    if (!campaignKeys.has(key) || clean.has(key) || !campaignLabel.test(value)) return null;
    clean.set(key, value);
  }
  const query = clean.toString();
  return query ? '?' + query : '';
}

function referrerOrigin(referrer: string): string {
  try {
    const url = new URL(referrer);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin + '/' : '';
  } catch {
    return '';
  }
}

export function createMetrica(id: number, browser: CounterWindow, page: CounterDocument) {
  let script: HTMLScriptElement | undefined;
  let loaded = false;
  let active = false;
  let storageFailed = false;
  let lastHitUrl: string | undefined;
  const listeners = new Set<() => void>();
  function hasSessionDenial() {
    try { return browser.sessionStorage?.getItem(metricaSessionDenialKey) === 'denied'; }
    catch { return false; }
  }
  function clearSessionDenial() {
    try { browser.sessionStorage?.removeItem(metricaSessionDenialKey); } catch { /* fail closed */ }
  }
  function persistDenial(): boolean {
    try {
      browser.localStorage.setItem(metricaConsentKey, 'denied');
      if (browser.localStorage.getItem(metricaConsentKey) === 'denied') return true;
    } catch { /* try removing the old permission */ }
    try {
      browser.localStorage.removeItem(metricaConsentKey);
      if (browser.localStorage.getItem(metricaConsentKey) !== 'allowed') return true;
    } catch { /* storage may be blocked */ }
    try { browser.sessionStorage?.setItem(metricaSessionDenialKey, 'denied'); } catch { /* in-memory refusal */ }
    return false;
  }

  function getConsent(): Consent | null {
    if (storageFailed || hasSessionDenial()) return 'denied';
    try {
      const value = browser.localStorage.getItem(metricaConsentKey);
      return value === 'allowed' || value === 'denied' ? value : null;
    } catch {
      return 'denied';
    }
  }

  function publicHitUrl(): string | null {
    const { origin, pathname, search, hash } = browser.location;
    if (getConsent() !== 'allowed' || origin !== siteOrigin || !publicPaths.has(pathname) || !publicHashes.has(hash)) return null;
    const query = campaignQuery(search);
    return query === null ? null : siteOrigin + pathname + query;
  }

  function canSend() {
    return publicHitUrl() !== null;
  }

  function sync() {
    const hitUrl = publicHitUrl();
    if (hitUrl === null) {
      if (active) browser.ym?.(id, 'destruct');
      active = false;
      return;
    }
    if (!script) {
      if (!browser.ym) {
        const queue: CounterStub = Object.assign(function () { queue.a.push(arguments); }, {
          a: [] as IArguments[],
          l: Date.now(),
        });
        browser.ym = queue;
      }
      script = page.createElement('script');
      script.async = true;
      script.referrerPolicy = 'no-referrer';
      script.src = 'https://mc.yandex.ru/metrika/tag.js';
      script.onload = () => {
        loaded = true;
        sync();
      };
      script.onerror = () => {
        script?.remove();
        script = undefined;
      };
      page.head.append(script);
    }
    if (!loaded || active || !browser.ym) return;
    browser.ym(id, 'init', {
      defer: true, trackHash: false, trackLinks: false, clickmap: false, webvisor: false,
      ecommerce: false, accurateTrackBounce: false, sendTitle: false, disableYtm: true,
    });
    active = true;
    if (lastHitUrl !== hitUrl) {
      browser.ym(id, 'hit', hitUrl, { referer: referrerOrigin(page.referrer) });
      lastHitUrl = hitUrl;
    }
  }

  return {
    getConsent,
    hasStorageWarning: () => storageFailed || hasSessionDenial(),
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    setConsent(value: Consent) {
      if (value === 'denied') {
        storageFailed = !persistDenial();
        if (!storageFailed) clearSessionDenial();
      } else {
        try {
          browser.localStorage.setItem(metricaConsentKey, value);
          if (browser.localStorage.getItem(metricaConsentKey) !== value) throw new Error('Consent was not stored');
          clearSessionDenial();
          storageFailed = hasSessionDenial();
        } catch {
          persistDenial();
          storageFailed = true;
        }
      }
      sync();
      for (const listener of listeners) listener();
      return getConsent();
    },
    sync,
    goal(name: string) {
      if (active && publicGoals.has(name) && canSend()) browser.ym?.(id, 'reachGoal', name);
    },
  };
}

export const metrica = typeof window !== 'undefined'
  ? createMetrica(114826862, window, document)
  : undefined;
