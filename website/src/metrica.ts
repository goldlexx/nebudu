import { languageRoots, siteOrigin } from './i18n/paths.ts';

export const metricaConsentKey = 'nebudu.analytics-consent.v1';
const publicPaths = new Set<string>(Object.values(languageRoots));
const publicHashes = new Set(['', '#top', '#tracker', '#directions', '#support', '#recovery', '#android', '#faq', '#analytics-settings']);
const publicGoals = new Set(['start_on_site', 'telegram_open', 'faq_open', 'recovery_expand']);

type Consent = 'allowed' | 'denied';
type CounterCommand = (id: number, method: string, ...args: unknown[]) => void;
type CounterStub = CounterCommand & { a: IArguments[]; l: number };
type CounterWindow = {
  location: Pick<Location, 'origin' | 'pathname' | 'search' | 'hash'>;
  localStorage: Pick<Storage, 'getItem' | 'setItem'>;
  ym?: CounterCommand;
};
type CounterDocument = {
  createElement(tag: 'script'): HTMLScriptElement;
  head: Pick<HTMLElement, 'append'>;
};

export function createMetrica(id: number, browser: CounterWindow, page: CounterDocument) {
  let script: HTMLScriptElement | undefined;
  let loaded = false;
  let active = false;
  let storageFailed = false;

  function getConsent(): Consent | null {
    if (storageFailed) return 'denied';
    try {
      const value = browser.localStorage.getItem(metricaConsentKey);
      return value === 'allowed' || value === 'denied' ? value : null;
    } catch {
      return 'denied';
    }
  }

  function canSend() {
    const { origin, pathname, search, hash } = browser.location;
    return getConsent() === 'allowed' && origin === siteOrigin && publicPaths.has(pathname) && !search && publicHashes.has(hash);
  }

  function sync() {
    if (!canSend()) {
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
    browser.ym(id, 'hit', siteOrigin + browser.location.pathname, { referer: '' });
  }

  return {
    getConsent,
    setConsent(value: Consent) {
      try {
        browser.localStorage.setItem(metricaConsentKey, value);
        storageFailed = false;
      } catch {
        storageFailed = true;
      }
      sync();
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
