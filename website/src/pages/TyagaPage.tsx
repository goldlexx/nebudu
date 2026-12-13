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
    <LandingLayout
      currentPage="tyaga"
      breadcrumbTitle={t('LandingLayout.craving')}
      sectionIds={['steps', 'faq']}
    >
      {({ personalReasons, onWorkspaceNavigate }) => (
        <>
          <section className="hero landing-hero container" id="support">
            <div className="inline-sos-grid">
              <div className="inline-sos-head">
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
                <p className="lead">
                  {t('TyagaPage.lead')}
                </p>
                <p className="note inline-sos-emergency">{EMERGENCY_HELP}</p>
              </div>

              <section className="stage inline-sos-card" aria-labelledby="inline-sos-heading">
                <h2 id="inline-sos-heading" className="sr-only">{t('TyagaPage.interactive')}</h2>
                <SosExercise
                  idPrefix="page"
                  personalReasons={personalReasons}
                  workspaceBasePath={homeHref}
                  onNavigateWorkspace={onWorkspaceNavigate}
                  onStartActivity={trackSosActivity}
                  showEmergencyDetails={false}
                  reasonsHeadingTag="h3"
                />
              </section>

              <div className="inline-sos-tail hero-tail">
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
                    href={localeHref(language, 'home', '#workspace/diary')}
                    onClick={() => {
                      onWorkspaceNavigate();
                      metrica?.goal('start_on_site');
                    }}
                  >
                    {t('TyagaPage.diary')}
                  </a>
                  <a className="btn" href={localeHref(language, 'smoke')}>
                    {t('TyagaPage.smokeTracker')}
                  </a>
                </div>
              </div>
            </div>
          </section>

          <section className="section" id="steps">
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
                <table className="seo-table" role="table">
                  <thead role="rowgroup">
                    <tr role="row">
                      <th scope="col" role="columnheader">{t('TyagaPage.step')}</th>
                      <th scope="col" role="columnheader">{t('TyagaPage.action')}</th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {WAVE_STEPS.map((row) => (
                      <tr key={row.number} role="row">
                        <th scope="row" role="rowheader">
                          <span className="step-num">{row.number}.</span>{' '}
                          <span className="step-title">{row.title}</span>
                        </th>
                        <td role="cell">{row.detail}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className="section faq-section" id="faq">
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
