import { useRef } from 'react';
import { AlcoholSafety } from '../components/AlcoholSafety';
import { SosExercise } from '../components/SosExercise';
import { ALCOHOL_WARNING, EMERGENCY_DETAILS, EMERGENCY_HELP } from '../content/siteContent';
import { getCurrentLanguage, t } from '../i18n/locale';
import { localeHref } from '../i18n/paths';
import { metrica } from '../metrica';
import { LandingLayout } from './LandingLayout';

const WAVE_STEPS = [
  {
    number: '1',
    title: t('TyagaPage.stepPause'),
    detail: t('TyagaPage.stepPauseDetail'),
  },
  {
    number: '2',
    title: t('TyagaPage.stepBreath'),
    detail: t('TyagaPage.stepBreathDetail'),
  },
  {
    number: '3',
    title: t('TyagaPage.stepReasons'),
    detail: t('TyagaPage.stepReasonsDetail'),
  },
  {
    number: '4',
    title: t('TyagaPage.stepSafety'),
    detail: t('TyagaPage.stepSafetyDetail'),
  },
] as const;

const TYAGA_FAQ = [
  {
    question: t('TyagaPage.timerQuestion'),
    answer: t('TyagaPage.timerAnswer'),
  },
  {
    question: t('TyagaPage.privacyQuestion'),
    answer: t('TyagaPage.privacyAnswer'),
  },
  {
    question: t('TyagaPage.withdrawalQuestion'),
    answer: t('siteContent.faqSafetyAnswer', { ALCOHOL_WARNING, EMERGENCY_DETAILS }),
  },
] as const;

export function TyagaPage() {
  const language = getCurrentLanguage();
  const homeHref = localeHref(language);
  const activityTrackedRef = useRef(false);
  const trackSosActivity = () => {
    if (activityTrackedRef.current) return;
    activityTrackedRef.current = true;
    metrica?.goal('sos_open');
  };

  return (
    <LandingLayout currentPage="tyaga" breadcrumbTitle={t('LandingLayout.craving')}>
      {({ personalReasons }) => (
        <>
          <section className="hero landing-hero container">
            <div className="inline-sos-grid">
              <div className="hero-copy">
                <div className="hero-head">
                  <span className="badge">
                    <span className="stop sm" aria-hidden="true" />
                    {t('TyagaPage.badge')}
                  </span>
                  <h1 className="landing-title">
                    {t('TyagaPage.title')}{' '}
                    <span className="nowrap">
                      {t('TyagaPage.accent')}
                      <i className="stop" aria-hidden="true" />
                    </span>
                  </h1>
                </div>

                <div className="hero-tail">
                  <p className="lead">
                    {t('TyagaPage.lead')}
                  </p>
                  <p className="note">{EMERGENCY_HELP}</p>
                  <details className="tune">
                    <summary>{t('TyagaPage.urgent')}</summary>
                    <div className="tune-body">
                      <AlcoholSafety />
                      <p className="note">{EMERGENCY_DETAILS}</p>
                    </div>
                  </details>
                  <div className="hero-ctas">
                    <a
                      className="btn btn-ink"
                      href={localeHref(language, 'home', language === 'ru' ? '#workspace' : '#workspace/diary')}
                      onClick={() => metrica?.goal('start_on_site')}
                    >
                      {t('TyagaPage.diary')}
                    </a>
                    <a className="btn" href={localeHref(language, 'smoke')}>
                      {t('TyagaPage.smokeTracker')}
                    </a>
                  </div>
                </div>
              </div>

              <div className="stage inline-sos-card" aria-label={t('TyagaPage.interactive')}>
                <SosExercise
                  idPrefix="page"
                  personalReasons={personalReasons}
                  workspaceBasePath={homeHref}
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
                  {t('TyagaPage.stepsHeading')}{' '}
                  <span className="nowrap">
                    {t('TyagaPage.stepsAccent')}
                    <i className="stop" aria-hidden="true" />
                  </span>
                </h2>
                <p>{t('TyagaPage.stepsIntro')}</p>
              </div>
              <div className="seo-table-wrap seo-table-wrap--cards seo-table-wrap--steps">
                <table className="seo-table">
                  <thead>
                    <tr>
                      <th scope="col">{t('TyagaPage.step')}</th>
                      <th scope="col">{t('TyagaPage.action')}</th>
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
                  {t('TyagaPage.faqHeading')}{' '}
                  <span className="nowrap">
                    {t('TyagaPage.faqAccent')}
                    <i className="stop" aria-hidden="true" />
                  </span>
                </h2>
                <p className="lead">
                  {t('TyagaPage.faqLead')}
                </p>
                <ul className="related-links">
                  <li>
                    <a href={localeHref(language, 'smoke')}>{t('TyagaPage.smokeCounter')}</a> — {t('TyagaPage.smokeNote')}
                  </li>
                  <li>
                    <a href={localeHref(language, 'drink')}>{t('TyagaPage.drinkCounter')}</a> — {t('TyagaPage.drinkNote')}
                  </li>
                  <li>
                    <a href={localeHref(language, 'android')}>{t('TyagaPage.android')}</a> — {t('TyagaPage.androidNote')}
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
