import { localeHref } from '../i18n/paths';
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
  onOpenDrinkTelegram?: (trigger: HTMLButtonElement) => void;
  onOpenWorkspace?: () => void;
}

export function Footer({
  theme,
  isWorkspace,
  basePath = '',
  onOpenDrinkTelegram,
  onOpenWorkspace,
}: FooterProps) {
  const language = getCurrentLanguage();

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
        <nav className="footer-links footer-links--site" aria-label={t('Footer.links')}>
          <div className="footer-link-group">
            <ExternalLink href={TELEGRAM_SMOKE_BOT.url}>
              <span className="footer-telegram"><TelegramIcon /><span className="footer-telegram-name">{t('siteContent.smoke')}</span>{' '}<span className="footer-telegram-platform"><span className="footer-telegram-connector">{t('Footer.telegramConnector')} </span>Telegram</span></span>
            </ExternalLink>
            <a href={localeHref(language, 'smoke')}>{t('Footer.smokeTracker')}</a>
          </div>
          <div className="footer-link-group">
            {onOpenDrinkTelegram ? (
              <button
                type="button"
                className="footer-link-btn"
                aria-haspopup="dialog"
                onClick={(event) => onOpenDrinkTelegram(event.currentTarget)}
              >
                <span className="footer-telegram"><TelegramIcon /><span className="footer-telegram-name">{t('siteContent.drink')}</span>{' '}<span className="footer-telegram-platform"><span className="footer-telegram-connector">{t('Footer.telegramConnector')} </span>Telegram</span></span>
              </button>
            ) : (
              <a href={`${basePath}#direction-drink`}>
                <span className="footer-telegram"><TelegramIcon /><span className="footer-telegram-name">{t('siteContent.drink')}</span>{' '}<span className="footer-telegram-platform"><span className="footer-telegram-connector">{t('Footer.telegramConnector')} </span>Telegram</span></span>
              </a>
            )}
            <a href={localeHref(language, 'drink')}>{t('Footer.drinkTracker')}</a>
          </div>
          <div className="footer-link-group footer-link-group--services">
            <a
              href={`${basePath}${WORKSPACE_HREF}`}
              onClick={() => {
                onOpenWorkspace?.();
                metrica?.goal('start_on_site');
              }}
            >
              {t('Footer.workspace')}
            </a>
            <a href={localeHref(language, 'tyaga')}>{t('Footer.cravingHelp')}</a>
            <a href={localeHref(language, 'android')}>{t('Footer.android')}</a>
          </div>
          <div className="footer-link-group footer-link-group--privacy">
            <a className="privacy-link" href={localeHref(language, 'privacy')}>{t('Footer.privacy')}</a>
            <AnalyticsConsent />
          </div>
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
