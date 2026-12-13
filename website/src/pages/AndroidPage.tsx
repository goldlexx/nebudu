import { useMemo, useState } from 'react';
import appIconRounded from '../assets/brand/icon-rounded.svg';
import { ExternalLink } from '../components/ExternalLink';
import { TrackSwitch } from '../components/TrackSwitch';
import { RUSTORE_APP_URL, type TrackId } from '../content/siteContent';
import { getCurrentLanguage, messageParts, t } from '../i18n/locale';
import { localeHref } from '../i18n/paths';
import { metrica } from '../metrica';
import { calculateDemoProgress, localizedDemoInput } from '../model/demo';
import { AndroidPhoneMockup } from '../sections/AndroidSection';
import { LandingLayout } from './LandingLayout';

const ANDROID_COMPARISON = [
  {
    feature: t('AndroidPage.internet'),
    android: t('AndroidPage.androidInternet'),
    web: t('AndroidPage.webInternet'),
    telegram: t('AndroidPage.telegramInternet'),
  },
  {
    feature: t('AndroidPage.storage'),
    android: t('AndroidPage.androidStorage'),
    web: t('AndroidPage.webStorage'),
    telegram: t('AndroidPage.telegramStorage'),
  },
  {
    feature: t('AndroidPage.widgets'),
    android: t('AndroidPage.androidWidgets'),
    web: t('AndroidPage.webWidgets'),
    telegram: t('AndroidPage.telegramWidgets'),
  },
  {
    feature: t('AndroidPage.backup'),
    android: t('AndroidPage.androidBackup'),
    web: t('AndroidPage.webBackup'),
    telegram: t('AndroidPage.telegramBackup'),
  },
  {
    feature: t('AndroidPage.pricing'),
    android: t('AndroidPage.free'),
    web: t('AndroidPage.free'),
    telegram: t('AndroidPage.free'),
  },
] as const;

const ANDROID_FAQ = [
  {
    question: t('AndroidPage.permissionsQuestion'),
    answer: t('AndroidPage.permissionsAnswer'),
  },
  {
    question: t('AndroidPage.cloudQuestion'),
    answer: t('AndroidPage.cloudAnswer'),
  },
  {
    question: t('AndroidPage.versionsQuestion'),
    answer: t('AndroidPage.versionsAnswer'),
  },
] as const;

export function AndroidPage() {
  const language = getCurrentLanguage();
  const [track, setTrack] = useState<TrackId>('smoke');
  const [explicitTrack, setExplicitTrack] = useState<TrackId | null>(null);
  const calc = useMemo(
    () => calculateDemoProgress(localizedDemoInput(track)),
    [track],
  );

  const handleTrackChange = (next: TrackId) => {
    setTrack(next);
    setExplicitTrack(next);
  };

  return (
    <LandingLayout
      currentPage="android"
      breadcrumbTitle={t('Header.android')}
      sectionIds={['comparison', 'faq']}
      explicitWorkspaceTrack={explicitTrack}
    >
      {({ openSos, onWorkspaceNavigate }) => (
        <>
          <section className="hero landing-hero container" id="android">
            <div className="android">
              <div>
                <div className="app-head">
                  <img
                    src={appIconRounded}
                    alt={t('AndroidSection.appIcon')}
                    className="app-icon-svg"
                    width={64}
                    height={64}
                  />
                  <div>
                    <span className="tag">{t('AndroidPage.availability')}</span>
                    <h1 className="app-title landing-title">
                      {t('AndroidPage.title')}{' '}
                      <span className="nowrap">
                        {t('AndroidPage.titleAccent')}
                        <i className="stop" aria-hidden="true" />
                      </span>
                    </h1>
                  </div>
                </div>

                <p className="lead">
                  {t('AndroidPage.lead')}
                </p>
                <p className="note android-note">
                  {t('AndroidPage.note')}
                </p>
                <div className="android-controls">
                  <TrackSwitch
                    track={track}
                    onChange={handleTrackChange}
                    ariaLabel={t('AndroidPage.demoTrack')}
                  />
                </div>
                <div className="hero-ctas">
                  <ExternalLink className="btn btn-green" href={RUSTORE_APP_URL}>
                    {t('AndroidSection.download')}
                  </ExternalLink>
                  <a
                    className="btn btn-ink"
                    href={localeHref(language, 'home', '#workspace')}
                    onClick={() => {
                      onWorkspaceNavigate();
                      metrica?.goal('start_on_site');
                    }}
                  >
                    {t('AndroidPage.websiteLink')}
                  </a>
                </div>
              </div>

              <AndroidPhoneMockup track={track} calc={calc} onOpenSos={openSos} />
            </div>
          </section>

          <section className="section" id="comparison">
            <div className="container">
              <div className="section-head">
                <h2>
                  {t('AndroidPage.comparisonHeading')}{' '}
                  <span className="nowrap">
                    {t('AndroidPage.comparisonAccent')}
                    <i className="stop" aria-hidden="true" />
                  </span>
                </h2>
                <p>{t('AndroidPage.comparisonIntro')}</p>
              </div>
              <div className="seo-table-wrap android-comparison">
                <table className="seo-table" role="table">
                  <thead role="rowgroup">
                    <tr role="row">
                      <th scope="col" role="columnheader">{t('AndroidPage.feature')}</th>
                      <th scope="col" role="columnheader">{t('AndroidPage.androidPlatform')}</th>
                      <th scope="col" role="columnheader">{t('AndroidPage.website')}</th>
                      <th scope="col" role="columnheader">{t('AndroidPage.telegram')}</th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {ANDROID_COMPARISON.map((row) => (
                      <tr key={row.feature} role="row">
                        <th scope="row" role="rowheader">{row.feature}</th>
                        <td role="cell">
                          <span className="table-cell-label" aria-hidden="true">{t('AndroidPage.androidPlatform')}</span>
                          {row.android}
                        </td>
                        <td role="cell">
                          <span className="table-cell-label" aria-hidden="true">{t('AndroidPage.website')}</span>
                          {row.web}
                        </td>
                        <td role="cell">
                          <span className="table-cell-label" aria-hidden="true">{t('AndroidPage.telegram')}</span>
                          {row.telegram}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="note recovery-note">
                {messageParts('AndroidPage.privacyNote', {
                  policy: <a key="policy" href={localeHref(language, 'privacy')}>{t('AndroidPage.privacy')}</a>,
                })}
              </p>
            </div>
          </section>

          <section className="section faq-section" id="faq">
            <div className="container about">
              <div>
                <h2>
                  {t('AndroidPage.faqHeading')}{' '}
                  <span className="nowrap">
                    {t('AndroidPage.faqAccent')}
                    <i className="stop" aria-hidden="true" />
                  </span>
                </h2>
                <p className="lead">
                  {t('AndroidPage.faqLead')}
                </p>
                <ul className="related-links">
                  <li>
                    <a href={localeHref(language, 'smoke')}>{t('AndroidPage.smokeTracker')}</a> — {t('AndroidPage.smokeNote')}
                  </li>
                  <li>
                    <a href={localeHref(language, 'drink')}>{t('AndroidPage.drinkTracker')}</a> — {t('AndroidPage.drinkNote')}
                  </li>
                  <li>
                    <a href={localeHref(language, 'tyaga')}>{t('AndroidPage.craving')}</a> — {t('AndroidPage.cravingNote')}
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
