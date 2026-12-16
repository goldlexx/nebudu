import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BrandMark } from '../components/BrandMark';
import { DrinkTelegramDialog } from '../components/DrinkTelegramDialog';
import { SectionStrip } from '../components/SectionStrip';
import { SkipLink } from '../components/SkipLink';
import { type ThemeChoice, type TrackId } from '../content/siteContent';
import { alternateLanguage, localeHref, type LandingPageKey } from '../i18n/paths';
import { useSectionLanguageHash } from '../i18n/sectionAnchor';
import { metrica } from '../metrica';
import { Footer } from '../sections/Footer';
import { MobileDock } from '../sections/MobileDock';
import { SosDialog } from '../sections/SosDialog';
import { loadPersonalSnapshot, mutatePersonalSnapshot } from '../storage/personalDb';
import { createSenderId, subscribeTabSync } from '../storage/tabSync';
import { clearLocalContext } from '../storage/localReset';
import { getContextTrack, setContextTrack, setPendingWorkspaceTrack } from '../storage/trackIntent';
import { applyTheme, getSystemTheme } from '../theme';
import { getCurrentLanguage, t } from '../i18n/locale.ts';

interface LandingLayoutProps {
  currentPage: LandingPageKey;
  breadcrumbTitle: string;
  sectionIds?: readonly string[];
  explicitWorkspaceTrack?: TrackId | null;
  children: (helpers: {
    openSos: (trigger: HTMLElement) => void;
    openDrinkTelegram: (trigger: HTMLElement) => void;
    onWorkspaceNavigate: () => void;
    personalReasons: readonly string[];
  }) => ReactNode;
}

const LANDING_NAV_ITEMS = [
  { key: 'smoke', label: 'LandingLayout.smokeNav' },
  { key: 'drink', label: 'LandingLayout.drinkNav' },
  { key: 'tyaga', label: 'LandingLayout.craving' },
  { key: 'android', label: 'Header.android' },
] as const;

export function LandingLayout({
  currentPage,
  breadcrumbTitle,
  sectionIds = [],
  explicitWorkspaceTrack = null,
  children,
}: LandingLayoutProps) {
  const [systemTheme, setSystemTheme] = useState<ThemeChoice | undefined>();
  const [themeOverride, setThemeOverride] = useState<ThemeChoice | undefined>();
  const [sosOpen, setSosOpen] = useState(false);
  const [reasons, setReasons] = useState<readonly string[]>([]);
  const [currentHash, setCurrentHash] = useState('');
  const drinkTelegramRef = useRef<HTMLDialogElement>(null);
  const senderIdRef = useRef<string>(createSenderId());
  const tabSyncRef = useRef<ReturnType<typeof subscribeTabSync> | null>(null);

  const language = getCurrentLanguage();
  const alternate = alternateLanguage(language);
  const homeHref = localeHref(language);
  const workspaceHref = localeHref(language, 'home', '#workspace');
  const languageHash = useSectionLanguageHash(sectionIds, currentHash);

  const effectiveTheme = themeOverride ?? systemTheme;

  const resolveWorkspaceTrack = useCallback((): TrackId | null => {
    if (currentPage === 'smoke' || currentPage === 'drink') return currentPage;
    if (explicitWorkspaceTrack) return explicitWorkspaceTrack;
    return getContextTrack();
  }, [currentPage, explicitWorkspaceTrack]);

  const prepareWorkspaceNavigation = useCallback(() => {
    const track = resolveWorkspaceTrack();
    if (track) {
      setPendingWorkspaceTrack(track);
      setContextTrack(track);
    }
  }, [resolveWorkspaceTrack]);

  const syncFromStorage = useCallback(async () => {
    try {
      const result = await loadPersonalSnapshot(Date.now(), { readOnly: true });
      if (result.status !== 'ready') return;
      const pref = result.snapshot.settings.theme;
      setThemeOverride(pref === 'light' || pref === 'dark' ? pref : undefined);
      const contextTrack = currentPage === 'tyaga' ? getContextTrack() : null;
      const trackReasons = currentPage === 'drink'
        ? result.snapshot.tracks.drink.reasons
        : currentPage === 'smoke'
          ? result.snapshot.tracks.smoke.reasons
          : contextTrack === 'drink'
            ? result.snapshot.tracks.drink.reasons
            : contextTrack === 'smoke'
              ? result.snapshot.tracks.smoke.reasons
              : [...result.snapshot.tracks.smoke.reasons, ...result.snapshot.tracks.drink.reasons];
      setReasons(trackReasons);
    } catch {
      // Игнорируем ошибку чтения необязательного локального контекста на публичной странице.
    }
  }, [currentPage]);

  useEffect(() => {
    if (currentPage === 'smoke' || currentPage === 'drink') {
      setContextTrack(currentPage);
    }
  }, [currentPage]);

  useEffect(() => {
    const syncHash = () => setCurrentHash(window.location.hash);
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemTheme(mq.matches ? 'dark' : 'light');
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    void syncFromStorage();
    const sync = subscribeTabSync(senderIdRef.current, (event) => {
      if (event.type === 'reset_all') clearLocalContext();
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
      <header className="site-header site-header--landing">
        <div className="container header-inner">
          <a href={homeHref} className="logo-link" aria-label={t('Header.home')}>
            <BrandMark theme={effectiveTheme} className="logo" />
          </a>
          <nav className="main-nav" aria-label={t('Header.nav')}>
            {LANDING_NAV_ITEMS.map((item) => (
              <a
                key={item.key}
                href={localeHref(language, item.key)}
                aria-current={item.key === currentPage ? 'page' : undefined}
              >
                {t(item.label)}
              </a>
            ))}
            <a
              href={workspaceHref}
              onClick={() => {
                prepareWorkspaceNavigation();
                metrica?.goal('start_on_site');
              }}
            >
              {t('Header.workspace')}
            </a>
          </nav>
          <div className="header-actions">
            <a
              className="btn btn-round locale-switch"
              href={localeHref(alternate, currentPage, languageHash)}
              hrefLang={alternate}
              aria-label={alternate.toUpperCase() + ' — ' + t('LanguageSwitch.label') + ': ' + t(`LanguageSwitch.${alternate}`)}
            >
              {alternate.toUpperCase()}
            </a>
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
              aria-haspopup="dialog"
              onClick={(e) => handleOpenSos(e.currentTarget)}
            >
              <span className="stop sm" aria-hidden="true" />
              {t('Header.sos')}
            </button>
          </div>
        </div>
      </header>
      <div className="site-scroll" id="siteScroll">
        <SectionStrip
          currentPage={currentPage}
          variant="landing"
          workspaceHref={workspaceHref}
          onWorkspaceClick={prepareWorkspaceNavigation}
        />
        <main id="top" tabIndex={-1}>
          <nav className="breadcrumbs container" aria-label={t('LandingLayout.breadcrumbs')}>
            <a href={homeHref}>{t('LandingLayout.home')}</a>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{breadcrumbTitle}</span>
          </nav>
          {children({
            openSos: handleOpenSos,
            openDrinkTelegram: handleOpenDrinkTelegram,
            onWorkspaceNavigate: prepareWorkspaceNavigation,
            personalReasons: reasons,
          })}
        </main>
        <Footer
          theme={effectiveTheme}
          isWorkspace={false}
          basePath={homeHref}
          onOpenDrinkTelegram={handleOpenDrinkTelegram}
          onOpenWorkspace={prepareWorkspaceNavigation}
        />
      </div>
      <MobileDock
        onOpenSos={handleOpenSos}
        homeHref={homeHref}
        workspaceHref={workspaceHref}
        homeActive={false}
        onOpenWorkspace={prepareWorkspaceNavigation}
      />
      <DrinkTelegramDialog dialogRef={drinkTelegramRef} />
      <SosDialog
        open={sosOpen}
        onClose={() => setSosOpen(false)}
        personalReasons={reasons.length > 0 ? reasons : undefined}
        workspaceBasePath={homeHref}
        onNavigateWorkspace={prepareWorkspaceNavigation}
      />
    </>
  );
}
