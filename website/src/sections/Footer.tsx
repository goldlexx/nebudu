import { localeHref } from '../i18n/paths';
import { getCurrentLanguage, t } from '../i18n/locale.ts';
import { BrandMark } from '../components/BrandMark';
import { AnalyticsConsent } from '../components/AnalyticsConsent';
import { TELEGRAM_SMOKE_BOT, type ThemeChoice } from '../content/siteContent';
import { ExternalLink } from '../components/ExternalLink';

import { TelegramIcon } from '../components/TelegramIcon';
import { WORKSPACE_HREF } from '../navigation';

interface FooterProps {
  theme?: ThemeChoice;
  isWorkspace: boolean;
}

export function Footer({ theme, isWorkspace }: FooterProps) {
  if (isWorkspace) {
    return (
      <footer className="footer footer-workspace container">
        <a className="privacy-link" href={localeHref(getCurrentLanguage(), 'privacy')}>{t('Footer.privacy')}</a>
        <AnalyticsConsent />
      </footer>
    );
  }

  return (
    <footer className="footer container">
      <div className="footer-inner">
        <div>
          <BrandMark theme={theme} className="logo" />
          <p>
            <strong>{t('Footer.motto')}</strong>{t('Footer.about')}
          </p>
        </div>
        <nav className="footer-links" aria-label={t('Footer.links')}>
          <ExternalLink href={TELEGRAM_SMOKE_BOT.url}>
            <TelegramIcon />
            <span>{t('Footer.smokeTelegram')}</span>
          </ExternalLink>
          <a href="#direction-drink">
            <TelegramIcon />
            <span>{t('Footer.drinkTelegram')}</span>
          </a>
          <a href={WORKSPACE_HREF}>{t('Footer.workspace')}</a>
          <a href="#android">{t('Footer.android')}</a>
          <a className="privacy-link" href={localeHref(getCurrentLanguage(), 'privacy')}>{t('Footer.privacy')}</a>
          <AnalyticsConsent />
        </nav>
      </div>
    </footer>
  );
}
