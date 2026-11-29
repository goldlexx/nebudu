import { BrandMark } from '../components/BrandMark';
import { TELEGRAM_DRINK_BOT, TELEGRAM_SMOKE_BOT, type ThemeChoice } from '../content/siteContent';

import { HOME_HREF, WORKSPACE_HREF } from '../navigation';

interface FooterProps {
  theme: ThemeChoice;
  isWorkspace: boolean;
}

export function Footer({ theme, isWorkspace }: FooterProps) {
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
            НЕ КУРЮ в Telegram ↗
          </a>
          <a href={TELEGRAM_DRINK_BOT.url} target="_blank" rel="noopener noreferrer">
            НЕ ПЬЮ в Telegram ↗
          </a>
          <a href={isWorkspace ? HOME_HREF : WORKSPACE_HREF}>
            {isWorkspace ? 'На главную' : 'Личное пространство'}
          </a>
          <a href="#android">Android-виджеты</a>
        </nav>
      </div>
    </footer>
  );
}
