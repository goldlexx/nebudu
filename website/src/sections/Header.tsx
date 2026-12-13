import { alternateLanguage, localeHref } from '../i18n/paths';
import { getCurrentLanguage, t } from '../i18n/locale.ts';
import { BrandMark } from '../components/BrandMark';
import type { ThemeChoice } from '../content/siteContent';
import { metrica } from '../metrica';

import { HOME_HREF, WORKSPACE_HREF } from '../navigation';

interface HeaderProps {
  theme?: ThemeChoice;
  isWorkspace: boolean;
  hash: string;
  hasDiaryDraft: boolean;
  onToggleTheme: () => void;
  onOpenSos: (trigger: HTMLElement) => void;
  onOpenWorkspace?: () => void;
  onLanguageSwitch?: () => void;
}

export function Header({
  theme,
  isWorkspace,
  hash,
  hasDiaryDraft,
  onToggleTheme,
  onOpenSos,
  onOpenWorkspace,
  onLanguageSwitch,
}: HeaderProps) {
  const language = alternateLanguage(getCurrentLanguage());
  const languageName = t(`LanguageSwitch.${language}`);
  return (
    <header className={isWorkspace ? 'site-header workspace-header' : 'site-header'}>
      <div className="container header-inner">
        <a href={HOME_HREF} className="logo-link" aria-label={t('Header.home')}>
          <BrandMark theme={theme} className="logo" />
        </a>
        {!isWorkspace && (
          <nav className="main-nav" aria-label={t('Header.nav')}>
            <a href="#directions">{t('Header.directions')}</a>
            <a href="#recovery">{t('Header.recovery')}</a>
            <a href="#android">{t('Header.android')}</a>
            <a href="#faq">{t('Header.faq')}</a>
            <a
              href={WORKSPACE_HREF}
              onClick={() => {
                onOpenWorkspace?.();
                metrica?.goal('start_on_site');
              }}
            >
              {t('Header.workspace')}
            </a>
          </nav>
        )}
        <div className="header-actions">
          <a
            className="btn btn-round locale-switch"
            href={localeHref(language, 'home', hash)}
            hrefLang={language}
            aria-label={`${language.toUpperCase()} — ${t('LanguageSwitch.label')}: ${languageName}`}
            onClick={(event) => {
              if (hasDiaryDraft && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey
                && !window.confirm(t('LanguageSwitch.confirm'))) {
                event.preventDefault();
                return;
              }
              onLanguageSwitch?.();
            }}
          >
            {language.toUpperCase()}
          </a>
          <button
            type="button"
            className="btn btn-round"
            id="themeToggle"
            aria-label={t('Header.theme')}
            aria-pressed={theme === 'dark'}
            onClick={onToggleTheme}
          >
            <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>
          </button>
          <button
            type="button"
            className="btn btn-green btn-sos"
            aria-haspopup="dialog"
            onClick={(e) => onOpenSos(e.currentTarget)}
          >
            <span className="stop sm" aria-hidden="true" />
            {t('Header.sos')}
          </button>
        </div>
      </div>
    </header>
  );
}
