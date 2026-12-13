import { localeHref, ruLandingPages } from '../i18n/paths';
import { getCurrentLanguage, t } from '../i18n/locale.ts';
import { BrandMark } from '../components/BrandMark';
import { AnalyticsConsent } from '../components/AnalyticsConsent';
import { TELEGRAM_SMOKE_BOT, type ThemeChoice } from '../content/siteContent';
import { ExternalLink } from '../components/ExternalLink';
import { metrica } from '../metrica';

import { TelegramIcon } from '../components/TelegramIcon';
import { WORKSPACE_HREF } from '../navigation';

interface FooterProps {
  theme?: ThemeChoice;
  isWorkspace: boolean;
  basePath?: string;
}

export function Footer({ theme, isWorkspace, basePath = '' }: FooterProps) {
  const language = getCurrentLanguage();
  const isRu = language === 'ru';

  if (isWorkspace) {
    return (
      <footer className="footer footer-workspace container">
        <a className="privacy-link" href={localeHref(language, 'privacy')}>{t('Footer.privacy')}</a>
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
        <nav className={isRu ? 'footer-links footer-links--ru' : 'footer-links'} aria-label={t('Footer.links')}>
          <ExternalLink className="footer-link-tg-smoke" href={TELEGRAM_SMOKE_BOT.url}>
            <span className="footer-telegram"><TelegramIcon /><span className="footer-telegram-name">{t('siteContent.smoke')}</span>{' '}<span className="footer-telegram-platform"><span className="footer-telegram-connector">{t('Footer.telegramConnector')} </span>Telegram</span></span>
          </ExternalLink>
          <a className="footer-link-tg-drink" href={`${basePath}#direction-drink`}>
            <span className="footer-telegram"><TelegramIcon /><span className="footer-telegram-name">{t('siteContent.drink')}</span>{' '}<span className="footer-telegram-platform"><span className="footer-telegram-connector">{t('Footer.telegramConnector')} </span>Telegram</span></span>
          </a>
          {isRu ? (
            <>
              <a className="footer-link-track-smoke" href={ruLandingPages.smoke}>Трекер «НЕ КУРЮ»</a>
              <a className="footer-link-track-drink" href={ruLandingPages.drink}>Трекер «НЕ ПЬЮ»</a>
              <a className="footer-link-workspace" href={`${basePath}${WORKSPACE_HREF}`} onClick={() => metrica?.goal('start_on_site')}>{t('Footer.workspace')}</a>
              <a className="footer-link-tyaga" href={ruLandingPages.tyaga}>Помощь при тяге</a>
              <a className="footer-link-android" href={ruLandingPages.android}>{t('Footer.android')}</a>
            </>
          ) : (
            <>
              <a className="footer-link-workspace" href={`${basePath}${WORKSPACE_HREF}`} onClick={() => metrica?.goal('start_on_site')}>{t('Footer.workspace')}</a>
              <a className="footer-link-android" href={`${basePath}#android`}>{t('Footer.android')}</a>
            </>
          )}
          <a className="privacy-link footer-link-privacy" href={localeHref(language, 'privacy')}>{t('Footer.privacy')}</a>
          <AnalyticsConsent />
        </nav>
      </div>
      <section className="footer-support" aria-labelledby="footer-support-title">
        <div className="footer-support-copy">
          <h2 id="footer-support-title">{t('Footer.supportTitle')}</h2>
          <p>{t('Footer.supportText')}</p>
        </div>
        <ExternalLink className="btn btn-green btn-compact" href="https://yoomoney.ru/fundraise/1M015GU75OA.261205">
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path fill="currentColor" d="M12 21 3.7 12.7a5.3 5.3 0 0 1 7.5-7.5l.8.8.8-.8a5.3 5.3 0 0 1 7.5 7.5Z" />
          </svg>
          {t('Footer.supportTitle')}
        </ExternalLink>
      </section>
    </footer>
  );
}
