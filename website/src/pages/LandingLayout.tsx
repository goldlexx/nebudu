import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BrandMark } from '../components/BrandMark';
import { DrinkTelegramDialog } from '../components/DrinkTelegramDialog';
import { SkipLink } from '../components/SkipLink';
import { type ThemeChoice } from '../content/siteContent';
import { ruLandingPages, type LandingPageKey } from '../i18n/paths';
import { metrica } from '../metrica';
import { Footer } from '../sections/Footer';
import { MobileDock } from '../sections/MobileDock';
import { SosDialog } from '../sections/SosDialog';
import { loadPersonalSnapshot, mutatePersonalSnapshot } from '../storage/personalDb';
import { createSenderId, subscribeTabSync } from '../storage/tabSync';
import { applyTheme, getSystemTheme } from '../theme';
import { t } from '../i18n/locale.ts';

interface LandingLayoutProps {
  currentPage: LandingPageKey;
  breadcrumbTitle: string;
  onOpenDrinkTelegramRef?: (openFn: (trigger: HTMLElement) => void) => void;
  children: (helpers: {
    openSos: (trigger: HTMLElement) => void;
    openDrinkTelegram: (trigger: HTMLElement) => void;
    personalReasons: readonly string[];
  }) => ReactNode;
}

const LANDING_NAV_ITEMS: readonly { key: LandingPageKey; href: string; label: string }[] = [
  { key: 'smoke', href: ruLandingPages.smoke, label: 'НЕ КУРЮ' },
  { key: 'drink', href: ruLandingPages.drink, label: 'НЕ ПЬЮ' },
  { key: 'tyaga', href: ruLandingPages.tyaga, label: 'Тяга сейчас' },
  { key: 'android', href: ruLandingPages.android, label: 'Android' },
];

export function LandingLayout({
  currentPage,
  breadcrumbTitle,
  children,
}: LandingLayoutProps) {
  const [systemTheme, setSystemTheme] = useState<ThemeChoice | undefined>();
  const [themeOverride, setThemeOverride] = useState<ThemeChoice | undefined>();
  const [sosOpen, setSosOpen] = useState(false);
  const [reasons, setReasons] = useState<readonly string[]>([]);
  const drinkTelegramRef = useRef<HTMLDialogElement>(null);
  const senderIdRef = useRef<string>(createSenderId());
  const tabSyncRef = useRef<ReturnType<typeof subscribeTabSync> | null>(null);

  const effectiveTheme = themeOverride ?? systemTheme;

  const syncFromStorage = useCallback(async () => {
    try {
      const result = await loadPersonalSnapshot(Date.now(), { readOnly: true });
      if (result.status !== 'ready') return;
      const pref = result.snapshot.settings.theme;
      setThemeOverride(pref === 'light' || pref === 'dark' ? pref : undefined);
      const trackReasons = currentPage === 'drink'
        ? result.snapshot.tracks.drink.reasons
        : currentPage === 'smoke'
          ? result.snapshot.tracks.smoke.reasons
          : [...result.snapshot.tracks.smoke.reasons, ...result.snapshot.tracks.drink.reasons];
      setReasons(trackReasons);
    } catch {
      // Игнорируем ошибку чтения необязательного локального контекста на публичной странице.
    }
  }, [currentPage]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemTheme(mq.matches ? 'dark' : 'light');
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    void syncFromStorage();
    const sync = subscribeTabSync(senderIdRef.current, () => {
      void syncFromStorage();
    });
    tabSyncRef.current = sync;
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) void syncFromStorage();
    };
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('pageshow', onPageShow);
      sync.close();
      tabSyncRef.current = null;
    };
  }, [syncFromStorage]);

  useLayoutEffect(() => {
    if (effectiveTheme) applyTheme(effectiveTheme);
  }, [effectiveTheme]);

  useEffect(() => {
    document.documentElement.dataset.track = currentPage === 'drink' ? 'drink' : 'smoke';
  }, [currentPage]);

  const handleToggleTheme = async () => {
    const next: ThemeChoice = (effectiveTheme ?? getSystemTheme()) === 'dark' ? 'light' : 'dark';
    setThemeOverride(next);
    const res = await mutatePersonalSnapshot((snapshot) => ({
      ...snapshot,
      settings: { ...snapshot.settings, theme: next },
    }));
    if (res.status === 'saved') {
      tabSyncRef.current?.publish('updated', res.meta.resetEpoch, res.meta.revision);
    }
  };

  const handleOpenSos = (trigger: HTMLElement) => {
    trigger.focus({ preventScroll: true });
    metrica?.goal('sos_open');
    setSosOpen(true);
  };

  const handleOpenDrinkTelegram = (trigger: HTMLElement) => {
    trigger.focus({ preventScroll: true });
    drinkTelegramRef.current?.showModal();
  };

  return (
    <>
      <SkipLink target="top" />
      <header className="site-header">
        <div className="container header-inner">
          <a href="/" className="logo-link" aria-label={t('Header.home')}>
            <BrandMark theme={effectiveTheme} className="logo" />
          </a>
          <nav className="main-nav" aria-label={t('Header.nav')}>
            {LANDING_NAV_ITEMS.map((item) => (
              <a
                key={item.key}
                href={item.href}
                aria-current={item.key === currentPage ? 'page' : undefined}
              >
                {item.label}
              </a>
            ))}
            <a href="/#workspace" onClick={() => metrica?.goal('start_on_site')}>
              {t('Header.workspace')}
            </a>
          </nav>
          <div className="header-actions">
            <button
              type="button"
              className="btn btn-round"
              id="themeToggle"
              aria-label={t('Header.theme')}
              aria-pressed={effectiveTheme === 'dark'}
              onClick={handleToggleTheme}
            >
              <span aria-hidden="true">{effectiveTheme === 'dark' ? '☀' : '☾'}</span>
            </button>
            <button
              type="button"
              className="btn btn-green btn-sos"
              onClick={(e) => handleOpenSos(e.currentTarget)}
            >
              <span className="stop sm" aria-hidden="true" />
              {t('Header.sos')}
            </button>
          </div>
        </div>
      </header>
      <div className="site-scroll" id="siteScroll">
        <main id="top" tabIndex={-1}>
          <nav className="breadcrumbs container" aria-label="Хлебные крошки">
            <a href="/">Главная</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{breadcrumbTitle}</span>
          </nav>
          {children({
            openSos: handleOpenSos,
            openDrinkTelegram: handleOpenDrinkTelegram,
            personalReasons: reasons,
          })}
        </main>
        <Footer theme={effectiveTheme} isWorkspace={false} basePath="/" />
      </div>
      <MobileDock
        onOpenSos={handleOpenSos}
        homeHref="/"
        workspaceHref="/#workspace"
        homeActive={false}
      />
      <DrinkTelegramDialog dialogRef={drinkTelegramRef} />
      <SosDialog
        open={sosOpen}
        onClose={() => setSosOpen(false)}
        personalReasons={reasons.length > 0 ? reasons : undefined}
        workspaceBasePath="/"
      />
    </>
  );
}
