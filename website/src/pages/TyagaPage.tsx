import { useRef } from 'react';
import { AlcoholSafety } from '../components/AlcoholSafety';
import { SosExercise } from '../components/SosExercise';
import { ALCOHOL_WARNING, EMERGENCY_DETAILS, EMERGENCY_HELP } from '../content/siteContent';
import { ruLandingPages } from '../i18n/paths';
import { metrica } from '../metrica';
import { LandingLayout } from './LandingLayout';

const WAVE_STEPS = [
  {
    number: '1',
    title: 'Пятиминутная пауза',
    detail: 'Запустите таймер на 5 минут, чтобы сделать паузу и не принимать решение импульсивно. Если после сигнала всё ещё тяжело, паузу можно запустить снова.',
  },
  {
    number: '2',
    title: 'Дыхание 4 и 6 секунд',
    detail: 'Мягкий вдох на 4 секунды и спокойный длинный выдох на 6 секунд без задержки дыхания.',
  },
  {
    number: '3',
    title: 'Опора на свои причины',
    detail: 'Откройте список личных причин, которые вы сохранили ранее в личном пространстве браузера.',
  },
  {
    number: '4',
    title: 'Оценка безопасности',
    detail: 'Спокойно оцените самочувствие. Если симптомы кажутся опасными, обратитесь за срочной помощью (112).',
  },
] as const;

const TYAGA_FAQ = [
  {
    question: 'Зачем нужен таймер на 5 минут?',
    answer: 'Пять минут — это короткая пауза, которая помогает замедлиться и переключить внимание на дыхание или личные причины. Таймер работает по конечному времени, поэтому не сбивается при сворачивании вкладки; при желании его можно запустить повторно.',
  },
  {
    question: 'Видит ли кто-то, какие причины я сохранил?',
    answer: 'Нет. Причины читаются только локально из IndexedDB вашего браузера. Переходы с публичной страницы при тяге в аналитику не содержат ваших текстов или заметок.',
  },
  {
    question: 'Если мне стало плохо при отказе от алкоголя, что делать?',
    answer: `${ALCOHOL_WARNING} ${EMERGENCY_DETAILS} В этих случаях звоните 112.`,
  },
] as const;

export function TyagaPage() {
  const activityTrackedRef = useRef(false);
  const trackSosActivity = () => {
    if (activityTrackedRef.current) return;
    activityTrackedRef.current = true;
    metrica?.goal('sos_open');
  };

  return (
    <LandingLayout currentPage="tyaga" breadcrumbTitle="Тяга сейчас">
      {({ personalReasons }) => (
        <>
          <section className="hero landing-hero container">
            <div className="inline-sos-grid">
              <div className="hero-copy">
                <div className="hero-head">
                  <span className="badge">
                    <span className="stop sm" aria-hidden="true" />
                    Поддержка прямо сейчас · 5 минут
                  </span>
                  <h1 className="landing-title">
                    Помощь при{' '}
                    <span className="nowrap">
                      тяге
                      <i className="stop" aria-hidden="true" />
                    </span>
                  </h1>
                </div>

                <div className="hero-tail">
                  <p className="lead">
                    Пятиминутный таймер отсрочки и дыхание 4 на 6 секунд открываются сразу на странице — без регистрации и лишних экранов.
                  </p>
                  <p className="note">{EMERGENCY_HELP}</p>
                  <details className="tune">
                    <summary>Когда нужна срочная или врачебная помощь</summary>
                    <div className="tune-body">
                      <AlcoholSafety />
                      <p className="note">{EMERGENCY_DETAILS}</p>
                    </div>
                  </details>
                  <div className="hero-ctas">
                    <a
                      className="btn btn-ink"
                      href="/#workspace"
                      onClick={() => metrica?.goal('start_on_site')}
                    >
                      Перейти в дневник
                    </a>
                    <a className="btn" href={ruLandingPages.smoke}>
                      Трекер «НЕ КУРЮ»
                    </a>
                  </div>
                </div>
              </div>

              <div className="stage inline-sos-card" aria-label="Интерактивная помощь при тяге">
                <SosExercise
                  idPrefix="page"
                  personalReasons={personalReasons}
                  workspaceBasePath="/"
                  onStartActivity={trackSosActivity}
                  showEmergencyDetails={false}
                  reasonsHeadingTag="h2"
                />
              </div>
            </div>
          </section>

          <section className="section">
            <div className="container">
              <div className="section-head">
                <h2>
                  Один момент за{' '}
                  <span className="nowrap">
                    раз
                    <i className="stop" aria-hidden="true" />
                  </span>
                </h2>
                <p>Четыре простых действия на время сильной тяги к сигаретам или алкоголю.</p>
              </div>
              <div className="seo-table-wrap seo-table-wrap--cards seo-table-wrap--steps">
                <table className="seo-table">
                  <thead>
                    <tr>
                      <th scope="col">Шаг</th>
                      <th scope="col">Что сделать</th>
                    </tr>
                  </thead>
                  <tbody>
                    {WAVE_STEPS.map((row) => (
                      <tr key={row.number}>
                        <th scope="row">
                          <span className="step-num">{row.number}.</span>{' '}
                          <span className="step-title">{row.title}</span>
                        </th>
                        <td>{row.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className="section faq-section">
            <div className="container about">
              <div>
                <h2>
                  Важно о{' '}
                  <span className="nowrap">
                    поддержке
                    <i className="stop" aria-hidden="true" />
                  </span>
                </h2>
                <p className="lead">
                  «Не буду.» — инструмент самоподдержки, он не заменяет экстренную или врачебную помощь.
                </p>
                <ul className="related-links">
                  <li>
                    <a href={ruLandingPages.smoke}>Счётчик «НЕ КУРЮ»</a> — экономия и этапы без сигарет
                  </li>
                  <li>
                    <a href={ruLandingPages.drink}>Счётчик «НЕ ПЬЮ»</a> — календарь, дневник и восстановление
                  </li>
                  <li>
                    <a href={ruLandingPages.android}>Android-приложение</a> — виджет «Тяга сейчас» на экране телефона
                  </li>
                </ul>
              </div>
              <div className="faq">
                {TYAGA_FAQ.map((item) => (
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
