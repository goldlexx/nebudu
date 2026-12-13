import { t } from '../i18n/locale.ts';
import { getCurrentLanguage } from '../i18n/locale.ts';
import { ruLandingPages } from '../i18n/paths';
import { useEffect, useState } from 'react';
import appIconRounded from '../assets/brand/icon-rounded.svg';
import { RUSTORE_APP_URL, type TrackId } from '../content/siteContent';
import { ExternalLink } from '../components/ExternalLink';
import type { DemoCalculation } from '../model/demo';

interface AndroidSectionProps {
  track: TrackId;
  calc: DemoCalculation;
  onOpenSos: (trigger: HTMLElement) => void;
}

const WEEKDAYS_SHORT = [t('AndroidSection.sun'), t('AndroidSection.mon'), t('AndroidSection.tue'), t('AndroidSection.wed'), t('AndroidSection.thu'), t('AndroidSection.fri'), t('AndroidSection.sat')] as const;

export function AndroidPhoneMockup({ track, calc, onOpenSos }: AndroidSectionProps) {
  const isSmoke = track === 'smoke';
  const [weekday, setWeekday] = useState(0);
  useEffect(() => setWeekday(new Date().getDay()), []);

  return (
    <div className="mockup-wrap">
      <p className="demo-caption">{t('AndroidSection.demoLabel')}</p>
      <div
        className="phone"
        id="phoneMockup"
        role="group"
        aria-label={t('AndroidSection.demoAlt')}
      >
        <div className="phone-status">
          <span className="tabular">{t('AndroidSection.clock')}</span>
          <span id="widgetTrackLabel">{t(isSmoke ? 'siteContent.smoke' : 'siteContent.drink')}</span>
          <span>{t('Header.android')}</span>
        </div>

        <div className="w-row">
          <div className="w w-green">
            <span className="s" id="wTrackSub">
              {isSmoke ? t('AndroidSection.smokeWidget') : t('AndroidSection.drinkWidget')}
            </span>
            <span className="v tabular" id="wDays">
              {t('AndroidSection.shortDays', { days: calc.days })}
            </span>
            <span className="s">{t('AndroidSection.motto')}</span>
          </div>
          <div className="w">
            <span className="s">{t('AndroidSection.savings')}</span>
            <span className="v tabular money-value" data-long={calc.savedFormatted.length > 9} id="wSaved">
              {calc.savedFormatted}
            </span>
            <span className="s" id="wSecond">
              {isSmoke ? calc.avoidedFormatted : t('AndroidSection.soberRhythm')}
            </span>
          </div>
        </div>

        <div className="w w-action">
          <div>
            <div className="w-action-title">{t('AndroidSection.sos')}</div>
            <div className="s">{t('AndroidSection.breath')}</div>
          </div>
          <button
            type="button"
            className="w-btn"
            aria-label={`${t('AndroidSection.pause')}. ${t('SupportSection.open')}`}
            aria-haspopup="dialog"
            onClick={(e) => onOpenSos(e.currentTarget)}
          >
            {t('AndroidSection.pause')}
          </button>
        </div>

        <div className="w">
          <div className="w-week-head">
            <span className="s">{t('AndroidSection.lastWeek')}</span>
            <span className="s">{t('AndroidSection.brand')}</span>
          </div>
          <div className="w-week" id="widgetWeek" aria-hidden="true">
            {WEEKDAYS_SHORT.map((_, index) => (
              <div key={index} className="w-day">
                <div className={6 - index < calc.days ? 'w-dot on' : 'w-dot'} />
                <span>{WEEKDAYS_SHORT[(weekday + index + 1) % 7]}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AndroidSection({ track, calc, onOpenSos }: AndroidSectionProps) {
  const isRu = getCurrentLanguage() === 'ru';

  return (
    <section className="section" id="android">
      <div className="container android">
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
              <span className="tag">{t('AndroidSection.compatibility')}</span>
              <h2 className="app-title">
                {t('AndroidSection.title')}<span className="nowrap">{t('AndroidSection.widgets')}<i className="stop" aria-hidden="true" /></span>
              </h2>
            </div>
          </div>

          <p className="lead">
            {t('AndroidSection.description')}
          </p>
          <p className="note android-note">{t('AndroidSection.launchStatus')}</p>
          <ExternalLink className="btn btn-green android-download" href={RUSTORE_APP_URL}>
            {t('AndroidSection.download')}
          </ExternalLink>
          {isRu && (
            <p className="section-more">
              <a href={ruLandingPages.android}>Подробнее о приложении и виджетах</a>
            </p>
          )}
        </div>

        <AndroidPhoneMockup track={track} calc={calc} onOpenSos={onOpenSos} />
      </div>
    </section>
  );
}
