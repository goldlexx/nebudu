import { useMemo, useState } from 'react';
import appIconRounded from '../assets/brand/icon-rounded.svg';
import { ExternalLink } from '../components/ExternalLink';
import { TrackSwitch } from '../components/TrackSwitch';
import { RUSTORE_APP_URL, type TrackId } from '../content/siteContent';
import { ruLandingPages } from '../i18n/paths';
import { metrica } from '../metrica';
import { DEFAULT_DEMO_INPUT, calculateDemoProgress } from '../model/demo';
import { AndroidPhoneMockup } from '../sections/AndroidSection';
import { LandingLayout } from './LandingLayout';

const ANDROID_COMPARISON = [
  {
    feature: 'Подключение к интернету',
    android: 'Не требуется, разрешение INTERNET отсутствует',
    web: 'Нужно только для загрузки статической страницы',
    telegram: 'Работает онлайн внутри мессенджера',
  },
  {
    feature: 'Где хранятся записи',
    android: 'Локально в SQLite (Room) и DataStore',
    web: 'Локально в IndexedDB браузера',
    telegram: 'Отдельно на стороне соответствующего бота',
  },
  {
    feature: 'Виджеты на главный экран',
    android: 'Есть: счётчик дней, экономия, 7 дней и пауза при тяге',
    web: 'Нет системных виджетов Android',
    telegram: 'Нет виджетов на экран',
  },
  {
    feature: 'Резервное копирование',
    android: 'Ручной экспорт/импорт копии (облачный allowBackup отключён)',
    web: 'Ручной экспорт в JSON',
    telegram: 'История диалога в Telegram',
  },
  {
    feature: 'Цена и реклама',
    android: 'Бесплатно, без рекламы и подписок',
    web: 'Бесплатно, без рекламы и подписок',
    telegram: 'Бесплатно, без рекламы и подписок',
  },
] as const;

const ANDROID_FAQ = [
  {
    question: 'Какие разрешения запрашивает приложение «Не буду.»?',
    answer: 'Разрешения на интернет (INTERNET) у приложения нет. Разрешение на уведомления (POST_NOTIFICATIONS на Android 13+) запрашивается только после ручного включения ежедневных напоминаний в настройках, а RECEIVE_BOOT_COMPLETED нужно для их восстановления после перезагрузки.',
  },
  {
    question: 'Отправляются ли мои заметки в облако Google или на сервер?',
    answer: 'Нет. В приложении отключено системное облачное резервное копирование (android:allowBackup="false"), нет аналитики, регистрации и собственного backend-сервера.',
  },
  {
    question: 'Какие версии Android поддерживаются?',
    answer: 'Приложение «Не буду.» работает на устройствах с Android 8.0 и новее и доступно бесплатно в официальном каталоге RuStore.',
  },
] as const;

export function AndroidPage() {
  const [track, setTrack] = useState<TrackId>('smoke');
  const calc = useMemo(
    () => calculateDemoProgress({ ...DEFAULT_DEMO_INPUT, track }),
    [track],
  );

  return (
    <LandingLayout currentPage="android" breadcrumbTitle="Android">
      {({ openSos }) => (
        <>
          <section className="hero landing-hero container">
            <div className="android">
              <div>
                <div className="app-head">
                  <img
                    src={appIconRounded}
                    alt="Иконка приложения Не буду."
                    className="app-icon-svg"
                    width={64}
                    height={64}
                  />
                  <div>
                    <span className="tag">Доступно в RuStore · ru.nebudu.app</span>
                    <h1 className="app-title landing-title">
                      Android-приложение и{' '}
                      <span className="nowrap">
                        виджеты
                        <i className="stop" aria-hidden="true" />
                      </span>
                    </h1>
                  </div>
                </div>

                <p className="lead">
                  Отдельные трекеры «НЕ КУРЮ» и «НЕ ПЬЮ» на телефоне: виджеты главного экрана, расчёт экономии, дневник без оценок, дыхание 4 на 6 секунд и пятиминутный таймер при тяге.
                </p>
                <p className="note android-note">
                  Бесплатно. Без рекламы, подписок и интернета. Android 8.0 и новее.
                </p>
                <div className="android-controls">
                  <TrackSwitch
                    track={track}
                    onChange={setTrack}
                    ariaLabel="Направление на макете виджетов"
                  />
                </div>
                <div className="hero-ctas">
                  <ExternalLink className="btn btn-green android-download" href={RUSTORE_APP_URL}>
                    Скачать в RuStore
                  </ExternalLink>
                  <a
                    className="btn btn-ink"
                    href="/#workspace"
                    onClick={() => metrica?.goal('start_on_site')}
                  >
                    Веб-версия на сайте
                  </a>
                </div>
              </div>

              <AndroidPhoneMockup track={track} calc={calc} onOpenSos={openSos} />
            </div>
          </section>

          <section className="section">
            <div className="container">
              <div className="section-head">
                <h2>
                  Сравнение{' '}
                  <span className="nowrap">
                    форматов
                    <i className="stop" aria-hidden="true" />
                  </span>
                </h2>
                <p>Выберите формат под свои задачи — все направления проекта бесплатны и независимы.</p>
              </div>
              <div className="seo-table-wrap">
                <table className="seo-table">
                  <thead>
                    <tr>
                      <th scope="col">Параметр</th>
                      <th scope="col">Android (RuStore)</th>
                      <th scope="col">Сайт небуду.рф</th>
                      <th scope="col">Telegram-боты</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ANDROID_COMPARISON.map((row) => (
                      <tr key={row.feature}>
                        <th scope="row">{row.feature}</th>
                        <td>{row.android}</td>
                        <td>{row.web}</td>
                        <td>{row.telegram}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="note recovery-note">
                Подробности хранения данных описаны в{' '}
                <a href="/privacy/">Политике конфиденциальности</a>.
              </p>
            </div>
          </section>

          <section className="section faq-section">
            <div className="container about">
              <div>
                <h2>
                  Вопросы про{' '}
                  <span className="nowrap">
                    приложение
                    <i className="stop" aria-hidden="true" />
                  </span>
                </h2>
                <p className="lead">
                  У приложения нет собственного backend-сервера, рекламы, аналитики и платных функций.
                </p>
                <ul className="related-links">
                  <li>
                    <a href={ruLandingPages.smoke}>Трекер «НЕ КУРЮ»</a> — счётчик сигарет и этапы восстановления
                  </li>
                  <li>
                    <a href={ruLandingPages.drink}>Трекер «НЕ ПЬЮ»</a> — календарь и материалы об отказе от алкоголя
                  </li>
                  <li>
                    <a href={ruLandingPages.tyaga}>Помощь при тяге</a> — быстрый таймер и дыхание на сайте
                  </li>
                </ul>
              </div>
              <div className="faq">
                {ANDROID_FAQ.map((item) => (
                  <details
                    key={item.question}
                    onToggle={(event) => {
                      if (event.currentTarget.open) metrica?.goal('faq_open');
                    }}
                  >
                    <summary>{item.question}</summary>
                    <p>{item.answer}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        </>
      )}
    </LandingLayout>
  );
}
