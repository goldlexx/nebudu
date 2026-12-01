import { StrictMode, useEffect, useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrandMark } from './components/BrandMark';
import {
  TELEGRAM_DRINK_BOT,
  TELEGRAM_SMOKE_BOT,
  type ThemeChoice,
} from './content/siteContent';
import type { ThemePreference } from './model/personal';
import { loadPersonalSnapshot, mutatePersonalSnapshot } from './storage/personalDb';
import './styles/tokens.css';
import './styles/global.css';

function getSystemTheme(): ThemeChoice {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function PrivacyPage() {
  const [systemTheme, setSystemTheme] = useState(getSystemTheme);
  const [preference, setPreference] = useState<ThemePreference | null>(null);
  const [savingTheme, setSavingTheme] = useState(false);
  const theme = preference === null || preference === 'system' ? systemTheme : preference;

  useEffect(() => {
    let active = true;
    const loadTheme = async () => {
      const result = await loadPersonalSnapshot(undefined, { readOnly: true });
      if (active) setPreference(result.status === 'ready' ? result.snapshot.settings.theme : 'system');
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) void loadTheme();
    };
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = () => setSystemTheme(getSystemTheme());
    void loadTheme();
    window.addEventListener('pageshow', onPageShow);
    media.addEventListener('change', onSystemChange);
    return () => {
      active = false;
      window.removeEventListener('pageshow', onPageShow);
      media.removeEventListener('change', onSystemChange);
    };
  }, []);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = async () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setSavingTheme(true);
    await mutatePersonalSnapshot((snapshot) => ({
      ...snapshot,
      settings: { ...snapshot.settings, theme: nextTheme },
    }));
    setPreference(nextTheme);
    setSavingTheme(false);
  };

  if (preference === null) return null;

  return (
    <>
      <header className="site-header privacy-header">
        <div className="container header-inner">
          <a href="/" className="logo-link" aria-label="Не буду. — на главную">
            <BrandMark theme={theme} className="logo" />
          </a>
          <div className="header-actions">
            <button
              type="button"
              className="btn btn-round"
              aria-label="Переключить тему"
              aria-pressed={theme === 'dark'}
              disabled={savingTheme}
              onClick={toggleTheme}
            >
              <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>
            </button>
            <a href="/" className="btn btn-compact">
              На главную
            </a>
          </div>
        </div>
      </header>

      <main className="section privacy-page">
        <div className="container">
          <article className="privacy-doc" aria-labelledby="privacy-title">
            <p className="badge">
              <span className="stop sm" aria-hidden="true" />
              <span>ru.nebudu.app · небуду.рф</span>
            </p>
            <h1 id="privacy-title" className="privacy-title">
              Политика конфиден{'\u00ad'}циальности{'\u2060'}<i className="stop" aria-hidden="true" />
            </h1>
            <p className="lead">
              Редакция от 30 ноября 2026 года. Документ описывает обработку данных в Android-приложении
              «Не буду.» (<code>ru.nebudu.app</code>) и на сайте проекта <code>небуду.рф</code>.
            </p>

            <section className="privacy-section">
              <h2>1. Общие положения</h2>
              <p>
                «Не буду.» — бесплатный автономный социальный инструмент самопомощи при преодолении
                никотиновой и алкогольной зависимостей. Разработчик не собирает, не хранит на своих
                серверах, не анализирует, не продаёт и не передаёт третьим лицам персональные или
                пользовательские данные.
              </p>
            </section>

            <section className="privacy-section">
              <h2>2. Какие данные сохраняются локально</h2>
              <p>Все сведения, которые вы вводите, остаются исключительно на вашем устройстве:</p>
              <ul className="privacy-list">
                <li>
                  <strong>Android-приложение («Не буду.»):</strong> в локальной базе SQLite (Room) и
                  локальном хранилище настроек (DataStore) сохраняются выбранные направления («НЕ КУРЮ»,
                  «НЕ ПЬЮ»), даты старта и история завершённых попыток, параметры ориентировочного
                  расчёта, отметки состояния и заметки дневника, личные причины, параметры локальных
                  напоминаний и конфигурации виджетов рабочего стола. Системное облачное резервное
                  копирование Android отключено (<code>android:allowBackup=&quot;false&quot;</code>).
                </li>
                <li>
                  <strong>Сайт (небуду.рф):</strong> демонстрационный счётчик работает только в
                  оперативной памяти до перезагрузки страницы; записи личного пространства
                  сохраняются локально в <code>IndexedDB</code> вашего браузера.
                </li>
              </ul>
            </section>

            <section className="privacy-section">
              <h2>3. Отсутствие сети, аккаунтов, рекламы и аналитики</h2>
              <ul className="privacy-list">
                <li>
                  Android-приложение <strong>не запрашивает разрешение на доступ к интернету (<code>INTERNET</code>)</strong>{' '}
                  и работает полностью автономно.
                </li>
                <li>
                  В приложении и на сайте нет регистрации, учётных записей, рекламных SDK, рекламных
                  идентификаторов, трекеров и систем аналитики.
                </li>
                <li>
                  Сайт отдаётся как статические файлы, использует политику <code>no-referrer</code>{' '}
                  и обходится без сторонних скриптов и внешних шрифтов.
                </li>
              </ul>
            </section>

            <section className="privacy-section">
              <h2>4. Разрешения Android-приложения</h2>
              <ul className="privacy-list">
                <li>
                  <strong><code>POST_NOTIFICATIONS</code></strong> (Android 13 и выше) — запрашивается только
                  после явного включения пользователем ежедневного напоминания в разделе «Настройки». По
                  умолчанию напоминания выключены; при отказе или отзыве разрешения уведомления не
                  отправляются.
                </li>
                <li>
                  <strong><code>RECEIVE_BOOT_COMPLETED</code></strong> — используется только для
                  локального восстановления расписания уже включённых напоминаний после перезагрузки
                  устройства.
                </li>
                <li>
                  Служебные разрешения библиотек AndroidX Glance и WorkManager для обновления
                  виджетов (<code>WAKE_LOCK</code>, <code>ACCESS_NETWORK_STATE</code>,{' '}
                  <code>FOREGROUND_SERVICE</code>) не передают данные на внешние серверы из-за
                  отсутствия сетевого доступа у приложения.
                </li>
                <li>
                  Открытие настоящей страницы из карточки «Данные и конфиденциальность» выполняется
                  внешним браузером только по нажатию пользователя.
                </li>
              </ul>
            </section>

            <section className="privacy-section">
              <h2>5. Резервные копии и удаление данных</h2>
              <p>
                Вы можете вручную экспортировать личные данные в файл UTF-8 JSON. Восстановление из
                файла доступно в Android-приложении. Файл резервной копии не шифруется автоматически и
                сохраняется туда, куда вы укажете в системном проводнике — сохранность файла
                контролируется пользователем самостоятельно.
              </p>
              <p>
                В любой момент вы можете удалить записи отдельного направления («НЕ КУРЮ» или «НЕ ПЬЮ»),
                удалить все личные данные целиком в настройках, а также удалить само приложение или
                очистить данные сайта в браузере.
              </p>
            </section>

            <section className="privacy-section">
              <h2>6. Медицинская оговорка</h2>
              <p>
                Проект «Не буду.» носит информационный и поддерживающий характер, не является
                медицинским изделием, не ставит диагнозы и не заменяет консультацию врача. При судорогах,
                галлюцинациях, сильной спутанности сознания или угрозе жизни немедленно обратитесь за
                экстренной медицинской помощью по номеру <strong>112</strong>.
              </p>
            </section>

            <section className="privacy-section">
              <h2>7. Ресурсы проекта</h2>
              <p>
                Официальный сайт: <a href="/">небуду.рф</a>. Переходы в Telegram-боты проекта{' '}
                <a href={TELEGRAM_SMOKE_BOT.url} target="_blank" rel="noopener noreferrer">
                  {TELEGRAM_SMOKE_BOT.handle}
                </a>{' '}
                («НЕ КУРЮ») и{' '}
                <a href={TELEGRAM_DRINK_BOT.url} target="_blank" rel="noopener noreferrer">
                  {TELEGRAM_DRINK_BOT.handle}
                </a>{' '}
                («НЕ ПЬЮ») выполняются только по вашему явному действию и не передают персональные
                данные из приложения или сайта.
              </p>
            </section>
          </article>
        </div>
      </main>

      <footer className="footer container">
        <div className="footer-inner">
          <div>
            <BrandMark theme={theme} withTagline className="logo-tagline" />
            <p>
              <strong>Моя жизнь. Мой выбор.</strong> Бесплатный социальный проект помощи в
              преодолении зависимостей, небуду.рф.
            </p>
          </div>
          <nav className="footer-links" aria-label="Ссылки проекта">
            <a href="/">На главную</a>
            <a href="/#workspace">Личное пространство</a>
            <a href="/#android">Android-приложение</a>
          </nav>
        </div>
      </footer>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PrivacyPage />
  </StrictMode>,
);
