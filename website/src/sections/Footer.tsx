import { BrandMark } from '../components/BrandMark';
import { TELEGRAM_SMOKE_BOT, type ThemeChoice } from '../content/siteContent';

interface FooterProps {
  theme: ThemeChoice;
}

export function Footer({ theme }: FooterProps) {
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
          <a href="#directions">НЕ ПЬЮ (тестирование)</a>
          <a href="#workspace">Личное пространство</a>
          <a href="#android">Android-виджеты</a>
        </nav>
      </div>
    </footer>
  );
}
