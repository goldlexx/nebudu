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
            <span className="footer-telegram"><TelegramIcon />{t('Footer.smokeTelegram')}</span>
          </ExternalLink>
          <a href="#direction-drink">
            <span className="footer-telegram"><TelegramIcon />{t('Footer.drinkTelegram')}</span>
          </a>
          <a href={WORKSPACE_HREF}>{t('Footer.workspace')}</a>
          <a href="#android">{t('Footer.android')}</a>
          <a className="privacy-link" href={localeHref(getCurrentLanguage(), 'privacy')}>{t('Footer.privacy')}</a>
          <AnalyticsConsent />
        </nav>
      </div>
      <section className="footer-support" aria-labelledby="footer-support-title">
        <h2 id="footer-support-title">{t('Footer.supportTitle')}</h2>
        <p>{t('Footer.supportText')}</p>
        <ExternalLink className="btn btn-compact" href="https://t.tb.ru/pm_short/ATGt5dYp9ks">
          <span aria-hidden="true">♥</span> {t('Footer.supportTitle')}
        </ExternalLink>
      </section>
    </footer>
  );
}
