import { useMemo, useState } from 'react';
import { AlcoholSafety } from '../components/AlcoholSafety';
import { DemoCounterStage } from '../components/DemoCounterStage';
import { ExternalLink } from '../components/ExternalLink';
import { TelegramIcon } from '../components/TelegramIcon';
import {
  RECOVERY_DATA,
  RECOVERY_SOURCES,
  TELEGRAM_DRINK_BOT,
  TELEGRAM_SMOKE_BOT,
  type TrackId,
} from '../content/siteContent';
import { ruLandingPages } from '../i18n/paths';
import { metrica } from '../metrica';
import {
  DEFAULT_DEMO_INPUT,
  calculateDemoProgress,
  normalizeDemoInput,
  type DemoInput,
} from '../model/demo';
import { LandingLayout } from './LandingLayout';

interface TrackLandingCopy {
  badge: string;
  h1Prefix: string;
  h1Accent: string;
  lead: string;
  telegramLabel: string;
  recoveryHeading: string;
  recoveryAccent: string;
  recoveryIntro: string;
  formatsHeading: string;
  formatsAccent: string;
  faq: readonly { question: string; answer: string }[];
  related: readonly { href: string; title: string; note: string }[];
}

const TRACK_LANDING_COPY: Record<TrackId, TrackLandingCopy> = {
  smoke: {
    badge: 'Направление «НЕ КУРЮ» · бесплатно и без рекламы',
    h1Prefix: 'Счётчик дней без ',
    h1Accent: 'сигарет',
    lead: 'Посчитайте, сколько времени прошло без никотина, какая получилась экономия и сколько сигарет не выкурено. Для постоянных записей откройте локальное пространство в браузере, Telegram-бота или офлайн-виджеты Android.',
    telegramLabel: 'НЕ КУРЮ в Telegram',
    recoveryHeading: 'Этапы восстановления без ',
    recoveryAccent: 'сигарет',
    recoveryIntro: 'Ориентиры составлены по материалам ВОЗ, CDC и NHS. Индивидуальные сроки зависят от стажа и состояния здоровья.',
    formatsHeading: 'Где удобно вести счётчик ',
    formatsAccent: '«НЕ КУРЮ»',
    faq: [
      {
        question: 'Как рассчитывается экономия и количество невыкуренных сигарет?',
        answer: 'Счётчик умножает полные дни без сигарет на среднее число сигарет в день и делит на 20 сигарет в пачке, умножая на указанную цену пачки. Курсы валют не применяются.',
      },
      {
        question: 'Нужна ли регистрация, чтобы сохранять прогресс?',
        answer: 'Нет. В личном пространстве на сайте записи и дневник хранятся только в IndexedDB вашего браузера. Для мобильных уведомлений и переписки есть отдельный Telegram-бот @ne_kuryu_progress_bot.',
      },
      {
        question: 'Что делать, если сейчас сильная тяга закурить?',
        answer: 'Откройте инструмент помощи при тяге: дыхание 4 секунды на вдох и 6 секунд на спокойный выдох, а также пятиминутный таймер паузы помогают замедлиться и отложить импульсивное решение.',
      },
    ],
    related: [
      { href: ruLandingPages.tyaga, title: 'Помощь при тяге', note: 'Пятиминутный таймер и дыхание 4 на 6' },
      { href: ruLandingPages.drink, title: 'Направление «НЕ ПЬЮ»', note: 'Отдельный трекер и календарь без алкоголя' },
      { href: ruLandingPages.android, title: 'Android-приложение', note: 'Офлайн-виджеты на главный экран в RuStore' },
    ],
  },
  drink: {
    badge: 'Направление «НЕ ПЬЮ» · бесплатно и без рекламы',
    h1Prefix: 'Счётчик дней без ',
    h1Accent: 'алкоголя',
    lead: 'Спокойный счётчик трезвых дней и примерной экономии без оценок и осуждения. Отмечайте самочувствие в личном дневнике на устройстве, используйте пятиминутную паузу при тяге или откройте бот «НЕ ПЬЮ» в Telegram.',
    telegramLabel: 'НЕ ПЬЮ в Telegram',
    recoveryHeading: 'Этапы восстановления без ',
    recoveryAccent: 'алкоголя',
    recoveryIntro: 'Собрано по материалам NHS, наблюдательного исследования Mehta и соавт., материалов Leeds NHS и обзоров IARC. Оценка не заменяет консультацию врача.',
    formatsHeading: 'Форматы трекера ',
    formatsAccent: '«НЕ ПЬЮ»',
    faq: [
      {
        question: 'Безопасно ли резко прекращать употребление алкоголя самостоятельно?',
        answer: 'При физической зависимости резкий отказ от алкоголя может быть опасен. Обсудите безопасный план отказа с врачом. При судорогах, галлюцинациях или сильной спутанности сознания немедленно звоните 112.',
      },
      {
        question: 'Перечёркивает ли срыв прошлые дни и достижения?',
        answer: 'Нет. В личном пространстве «Не буду.» при перезапуске предыдущая попытка и открытые отметки сохраняются в истории направления.',
      },
      {
        question: 'Где хранятся дневник и личные причины?',
        answer: 'На сайте они остаются только локально в IndexedDB вашего браузера. В Android-приложении — на устройстве без доступа в интернет. Данные Telegram-бота хранятся отдельно по правилам Telegram.',
      },
    ],
    related: [
      { href: ruLandingPages.tyaga, title: 'Помощь при тяге', note: 'Дыхание, 5-минутный таймер и 112' },
      { href: ruLandingPages.smoke, title: 'Направление «НЕ КУРЮ»', note: 'Независимый счётчик и расчёт экономии сигарет' },
      { href: ruLandingPages.android, title: 'Android-приложение', note: 'Офлайн-виджеты и резервная копия на устройстве' },
    ],
  },
};

export function TrackLandingPage({ track }: { track: TrackId }) {
  const isSmoke = track === 'smoke';
  const copy = TRACK_LANDING_COPY[track];
  const stages = RECOVERY_DATA[track];
  const sources = RECOVERY_SOURCES[track];

  const [demoInput, setDemoInput] = useState<DemoInput>(() => ({
    ...DEFAULT_DEMO_INPUT,
    track,
  }));
  const demoCalc = useMemo(() => calculateDemoProgress(demoInput), [demoInput]);
  const updateDemoInput = (patch: Partial<DemoInput>) => {
    setDemoInput((prev) => normalizeDemoInput({ ...prev, ...patch, track }));
  };

  return (
    <LandingLayout currentPage={track} breadcrumbTitle={isSmoke ? 'НЕ КУРЮ' : 'НЕ ПЬЮ'}>
      {({ openDrinkTelegram }) => (
        <>
          <section className="hero landing-hero container">
            <div className="hero-grid">
              <div className="hero-copy">
                <div className="hero-head">
                  <span className="badge">
                    <span className="stop sm" aria-hidden="true" />
                    {copy.badge}
                  </span>
                  <h1 className="landing-title">
                    {copy.h1Prefix}
                    <span className="nowrap">
                      {copy.h1Accent}
                      <i className="stop" aria-hidden="true" />
                    </span>
                  </h1>
                </div>

                <div className="hero-tail">
                  <p className="lead">{copy.lead}</p>
                  {!isSmoke && <AlcoholSafety />}
                  <div className="hero-ctas">
                    {isSmoke ? (
                      <ExternalLink className="btn btn-ink hero-telegram" href={TELEGRAM_SMOKE_BOT.url}>
                        <TelegramIcon />
                        <span>{copy.telegramLabel}</span>
                      </ExternalLink>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-ink hero-telegram"
                        aria-haspopup="dialog"
                        onClick={(event) => openDrinkTelegram(event.currentTarget)}
                      >
                        <TelegramIcon />
                        <span>{copy.telegramLabel}</span>
                      </button>
                    )}
                    <a
                      className="btn btn-green"
                      href="/#workspace"
                      onClick={() => metrica?.goal('start_on_site')}
                    >
                      Открыть на сайте
                    </a>
                  </div>
                </div>
              </div>

              <DemoCounterStage
                input={demoInput}
                calc={demoCalc}
                onUpdateInput={updateDemoInput}
                showTrackSwitch={false}
              />
            </div>
          </section>

          <section className="section">
            <div className="container">
              <div className="section-head">
                <h2>
                  {copy.recoveryHeading}
                  <span className="nowrap">
                    {copy.recoveryAccent}
                    <i className="stop" aria-hidden="true" />
                  </span>
                </h2>
                <p>{copy.recoveryIntro}</p>
              </div>

              <div className="seo-table-wrap">
                <table className="seo-table">
                  <thead>
                    <tr>
                      <th scope="col">Срок</th>
                      <th scope="col">Что может меняться в организме</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stages.map((stage) => (
                      <tr key={stage.title}>
                        <th scope="row">{stage.title}</th>
                        <td>{stage.text}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="note recovery-note">Ориентиры восстановления. Сроки индивидуальны.</p>

              <details className="tune recovery-sources">
                <summary>Проверенные источники ({sources.length})</summary>
                {!isSmoke && (
                  <p className="note">
                    В месячном наблюдательном исследовании не участвовали люди с алкогольной зависимостью или диагностированной болезнью печени. Состояние печени влияет на сроки и степень восстановления.
                  </p>
                )}
                <ul className="sources-list">
                  {sources.map((source) => (
                    <li key={source.url}>
                      <ExternalLink href={source.url}>{source.label}</ExternalLink>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          </section>

          <section className="section">
            <div className="container">
              <div className="section-head">
                <h2>
                  {copy.formatsHeading}
                  <span className="nowrap">
                    {copy.formatsAccent}
                    <i className="stop" aria-hidden="true" />
                  </span>
                </h2>
              </div>
              <div className="seo-table-wrap seo-table-wrap--cards seo-table-wrap--formats">
                <table className="seo-table">
                  <thead>
                    <tr>
                      <th scope="col">Формат</th>
                      <th scope="col">Где хранятся записи</th>
                      <th scope="col">Ключевые возможности</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row" data-label="Формат">Сайт небуду.рф</th>
                      <td data-label="Где хранятся записи">Локально в IndexedDB браузера</td>
                      <td data-label="Ключевые возможности">Живой счётчик, дневник, история попыток, личные причины, экспорт JSON</td>
                    </tr>
                    <tr>
                      <th scope="row" data-label="Формат">
                        Telegram {isSmoke ? TELEGRAM_SMOKE_BOT.handle : TELEGRAM_DRINK_BOT.handle}
                      </th>
                      <td data-label="Где хранятся записи">Отдельно на стороне бота Telegram</td>
                      <td data-label="Ключевые возможности">Быстрый запуск и отметки в привычном мессенджере</td>
                    </tr>
                    <tr>
                      <th scope="row" data-label="Формат">Android (RuStore)</th>
                      <td data-label="Где хранятся записи">Локально в телефоне без интернета</td>
                      <td data-label="Ключевые возможности">Виджеты на рабочий стол, таймер при тяге, офлайн-напоминания</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className="section faq-section">
            <div className="container about">
              <div>
                <h2>
                  Частые{' '}
                  <span className="nowrap">
                    вопросы
                    <i className="stop" aria-hidden="true" />
                  </span>
                </h2>
                <p className="lead">
                  Все инструменты проекта «Не буду.» остаются бесплатными, без рекламы и продажи данных.
                </p>
                <ul className="related-links">
                  {copy.related.map((item) => (
                    <li key={item.href}>
                      <a href={item.href}>{item.title}</a> — {item.note}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="faq">
                {copy.faq.map((item) => (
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
