import { BrandMark } from '../components/BrandMark';
import type { ThemeChoice } from '../content/siteContent';

interface HeaderProps {
  theme: ThemeChoice;
  onToggleTheme: () => void;
  onOpenSos: (trigger: HTMLElement) => void;
}

export function Header({ theme, onToggleTheme, onOpenSos }: HeaderProps) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <a href="#top" className="logo-link" aria-label="Не буду. — на главную">
          <BrandMark theme={theme} className="logo" />
        </a>
        <nav className="main-nav" aria-label="Разделы сайта">
          <a href="#directions">Направления</a>
          <a href="#workspace">Личное пространство</a>
          <a href="#recovery">Восстановление</a>
          <a href="#android">Android</a>
          <a href="#faq">Вопросы</a>
        </nav>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-round"
            id="themeToggle"
            aria-label="Переключить тему"
            aria-pressed={theme === 'dark'}
            onClick={onToggleTheme}
          >
            <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>
          </button>
          <button
            type="button"
            className="btn btn-green btn-sos"
            onClick={(e) => onOpenSos(e.currentTarget)}
          >
            <span className="stop sm" aria-hidden="true" />
            Тяга сейчас
          </button>
        </div>
      </div>
    </header>
  );
}
