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
        <a className="privacy-link" href="/privacy/">Политика конфиденциальности</a>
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
            <strong>Моя жизнь. Мой выбор.</strong> Бесплатный социальный проект помощи в
            преодолении зависимостей, небуду.рф.
          </p>
        </div>
        <nav className="footer-links" aria-label="Ссылки проекта">
          <ExternalLink href={TELEGRAM_SMOKE_BOT.url}>
            <TelegramIcon />
            <span>НЕ КУРЮ в Telegram</span>
          </ExternalLink>
          <a href="#direction-drink">
            <TelegramIcon />
            <span>НЕ ПЬЮ в Telegram</span>
          </a>
          <a href={WORKSPACE_HREF}>Личное пространство</a>
          <a href="#android">Android-приложение</a>
          <a className="privacy-link" href="/privacy/">Политика конфиденциальности</a>
          <AnalyticsConsent />
        </nav>
      </div>
    </footer>
  );
}
