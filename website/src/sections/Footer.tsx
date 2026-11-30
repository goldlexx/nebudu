import { BrandMark } from '../components/BrandMark';
import { TELEGRAM_DRINK_BOT, TELEGRAM_SMOKE_BOT, type ThemeChoice } from '../content/siteContent';

import { TelegramIcon } from '../components/TelegramIcon';
import { WORKSPACE_HREF } from '../navigation';

interface FooterProps {
  theme: ThemeChoice;
  isWorkspace: boolean;
}

export function Footer({ theme, isWorkspace }: FooterProps) {
  if (isWorkspace) {
    return (
      <footer className="footer footer-workspace container">
        <span>Информация на сайте не является медицинской услугой и не заменяет врача.</span>{' '}
        <a href="/privacy/">Политика конфиденциальности</a>
      </footer>
    );
  }

  return (
    <footer className="footer container">
      <div className="footer-inner">
        <div>
          <BrandMark theme={theme} withTagline className="logo-tagline" />
          <p>
            <strong>Моя жизнь. Мой выбор.</strong> Бесплатный социальный проект помощи в
            преодолении зависимостей, небуду.рф. Информация на сайте не является медицинской услугой
            и не заменяет врача.
          </p>
        </div>
        <nav className="footer-links" aria-label="Ссылки проекта">
          <a href={TELEGRAM_SMOKE_BOT.url} target="_blank" rel="noopener noreferrer">
            <TelegramIcon />
            <span>НЕ КУРЮ в Telegram</span>
          </a>
          <a href={TELEGRAM_DRINK_BOT.url} target="_blank" rel="noopener noreferrer">
            <TelegramIcon />
            <span>НЕ ПЬЮ в Telegram</span>
          </a>
          <a href={WORKSPACE_HREF}>Личное пространство</a>
          <a href="#android">Android-приложение</a>
          <a href="/privacy/">Политика конфиденциальности</a>
        </nav>
      </div>
    </footer>
  );
}
