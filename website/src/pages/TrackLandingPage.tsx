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
import { getCurrentLanguage, t } from '../i18n/locale';
import { localeHref, type LandingPageKey } from '../i18n/paths';
import { metrica } from '../metrica';
import {
  localizedDemoInput,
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
  related: readonly { page: LandingPageKey; title: string; note: string }[];
}

const TRACK_LANDING_COPY: Record<TrackId, TrackLandingCopy> = {
  smoke: {
    badge: t('TrackLandingPage.smoke.badge'),
    h1Prefix: t('TrackLandingPage.smoke.h1Prefix'),
    h1Accent: t('TrackLandingPage.smoke.h1Accent'),
    lead: t('TrackLandingPage.smoke.lead'),
    telegramLabel: t('TrackLandingPage.smoke.telegramLabel'),
    recoveryHeading: t('TrackLandingPage.smoke.recoveryHeading'),
    recoveryAccent: t('TrackLandingPage.smoke.recoveryAccent'),
    recoveryIntro: t('TrackLandingPage.smoke.recoveryIntro'),
    formatsHeading: t('TrackLandingPage.smoke.formatsHeading'),
    formatsAccent: t('TrackLandingPage.smoke.formatsAccent'),
    faq: [
      {
        question: t('TrackLandingPage.smoke.calculationQuestion'),
        answer: t('TrackLandingPage.smoke.calculationAnswer'),
      },
      {
        question: t('TrackLandingPage.smoke.accountQuestion'),
        answer: t('TrackLandingPage.smoke.accountAnswer'),
      },
      {
        question: t('TrackLandingPage.smoke.helpQuestion'),
        answer: t('TrackLandingPage.smoke.helpAnswer'),
      },
    ],
    related: [
      { page: 'tyaga', title: t('TrackLandingPage.smoke.cravingTitle'), note: t('TrackLandingPage.smoke.cravingNote') },
      { page: 'drink', title: t('TrackLandingPage.smoke.drinkTitle'), note: t('TrackLandingPage.smoke.drinkNote') },
      { page: 'android', title: t('TrackLandingPage.smoke.androidTitle'), note: t('TrackLandingPage.smoke.androidNote') },
    ],
  },
  drink: {
    badge: t('TrackLandingPage.drink.badge'),
    h1Prefix: t('TrackLandingPage.drink.h1Prefix'),
    h1Accent: t('TrackLandingPage.drink.h1Accent'),
    lead: t('TrackLandingPage.drink.lead'),
    telegramLabel: t('TrackLandingPage.drink.telegramLabel'),
    recoveryHeading: t('TrackLandingPage.drink.recoveryHeading'),
    recoveryAccent: t('TrackLandingPage.drink.recoveryAccent'),
    recoveryIntro: t('TrackLandingPage.drink.recoveryIntro'),
    formatsHeading: t('TrackLandingPage.drink.formatsHeading'),
    formatsAccent: t('TrackLandingPage.drink.formatsAccent'),
    faq: [
      {
        question: t('TrackLandingPage.drink.withdrawalQuestion'),
        answer: t('TrackLandingPage.drink.withdrawalAnswer'),
      },
      {
        question: t('TrackLandingPage.drink.setbackQuestion'),
        answer: t('TrackLandingPage.drink.setbackAnswer'),
      },
      {
        question: t('TrackLandingPage.drink.storageQuestion'),
        answer: t('TrackLandingPage.drink.storageAnswer'),
      },
    ],
    related: [
      { page: 'tyaga', title: t('TrackLandingPage.drink.cravingTitle'), note: t('TrackLandingPage.drink.cravingNote') },
      { page: 'smoke', title: t('TrackLandingPage.drink.smokeTitle'), note: t('TrackLandingPage.drink.smokeNote') },
      { page: 'android', title: t('TrackLandingPage.drink.androidTitle'), note: t('TrackLandingPage.drink.androidNote') },
    ],
  },
};

export function TrackLandingPage({ track }: { track: TrackId }) {
  const language = getCurrentLanguage();
  const isSmoke = track === 'smoke';
  const copy = TRACK_LANDING_COPY[track];
  const stages = RECOVERY_DATA[track];
  const sources = RECOVERY_SOURCES[track];

  const [demoInput, setDemoInput] = useState<DemoInput>(() => localizedDemoInput(track));
  const demoCalc = useMemo(() => calculateDemoProgress(demoInput), [demoInput]);
  const updateDemoInput = (patch: Partial<DemoInput>) => {
    setDemoInput((prev) => normalizeDemoInput({ ...prev, ...patch, track }));
  };

  return (
    <LandingLayout
      currentPage={track}
      breadcrumbTitle={t(isSmoke ? 'LandingLayout.smokeNav' : 'LandingLayout.drinkNav')}
      sectionIds={['recovery', 'formats', 'faq']}
    >
      {({ openDrinkTelegram, onWorkspaceNavigate }) => (
        <>
          <section className="hero landing-hero container" id="tracker">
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
                      href={localeHref(language, 'home', '#workspace')}
                      onClick={() => {
                        onWorkspaceNavigate();
                        metrica?.goal('start_on_site');
                      }}
                    >
                      {t('TrackLandingPage.open')}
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

          <section className="section" id="recovery">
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
                <table className="seo-table" role="table">
                  <thead role="rowgroup">
                    <tr role="row">
                      <th scope="col" role="columnheader">{t('TrackLandingPage.time')}</th>
                      <th scope="col" role="columnheader">{t('TrackLandingPage.changes')}</th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {stages.map((stage) => (
                      <tr key={stage.title} role="row">
                        <th scope="row" role="rowheader">{stage.title}</th>
                        <td role="cell">{stage.text}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="note recovery-note">{t('TrackLandingPage.timelineNote')}</p>

              <details className="tune recovery-sources">
                <summary>{t('TrackLandingPage.sources', { count: sources.length })}</summary>
                {!isSmoke && (
                  <p className="note">
                    {t('TrackLandingPage.studyNote')}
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

          <section className="section" id="formats">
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
                <table className="seo-table" role="table">
                  <thead role="rowgroup">
                    <tr role="row">
                      <th scope="col" role="columnheader">{t('TrackLandingPage.format')}</th>
                      <th scope="col" role="columnheader">{t('TrackLandingPage.storage')}</th>
                      <th scope="col" role="columnheader">{t('TrackLandingPage.features')}</th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    <tr role="row">
                      <th scope="row" role="rowheader">
                        <span className="table-cell-label" aria-hidden="true">{t('TrackLandingPage.format')}</span>
                        {t('TrackLandingPage.website')}
                      </th>
                      <td role="cell">
                        <span className="table-cell-label" aria-hidden="true">{t('TrackLandingPage.storage')}</span>
                        {t('TrackLandingPage.browserStorage')}
                      </td>
                      <td role="cell">
                        <span className="table-cell-label" aria-hidden="true">{t('TrackLandingPage.features')}</span>
                        {t('TrackLandingPage.websiteFeatures')}
                      </td>
                    </tr>
                    <tr role="row">
                      <th scope="row" role="rowheader">
                        <span className="table-cell-label" aria-hidden="true">{t('TrackLandingPage.format')}</span>
                        Telegram {isSmoke ? TELEGRAM_SMOKE_BOT.handle : TELEGRAM_DRINK_BOT.handle}
                      </th>
                      <td role="cell">
                        <span className="table-cell-label" aria-hidden="true">{t('TrackLandingPage.storage')}</span>
                        {t('TrackLandingPage.telegramStorage')}
                      </td>
                      <td role="cell">
                        <span className="table-cell-label" aria-hidden="true">{t('TrackLandingPage.features')}</span>
                        {t('TrackLandingPage.telegramFeatures')}
                      </td>
                    </tr>
                    <tr role="row">
                      <th scope="row" role="rowheader">
                        <span className="table-cell-label" aria-hidden="true">{t('TrackLandingPage.format')}</span>
                        Android (RuStore)
                      </th>
                      <td role="cell">
                        <span className="table-cell-label" aria-hidden="true">{t('TrackLandingPage.storage')}</span>
                        {t('TrackLandingPage.androidStorage')}
                      </td>
                      <td role="cell">
                        <span className="table-cell-label" aria-hidden="true">{t('TrackLandingPage.features')}</span>
                        {t('TrackLandingPage.androidFeatures')}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className="section faq-section" id="faq">
            <div className="container about">
              <div>
                <h2>
                  {t('TrackLandingPage.faqPrefix')}{' '}
                  <span className="nowrap">
                    {t('TrackLandingPage.faqAccent')}
                    <i className="stop" aria-hidden="true" />
                  </span>
                </h2>
                <p className="lead">
                  {t('TrackLandingPage.pledge')}
                </p>
                <ul className="related-links">
                  {copy.related.map((item) => (
                    <li key={item.page}>
                      <a href={localeHref(language, item.page)}>{item.title}</a> — {item.note}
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
