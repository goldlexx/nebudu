import { t } from '../i18n/locale.ts';
interface SupportSectionProps {
  onOpenSos: (trigger: HTMLElement) => void;
}

export function SupportSection({ onOpenSos }: SupportSectionProps) {
  return (
    <section className="section" id="support">
      <div className="container">
        <div className="sos-band">
          <div>
            <span className="badge sos-badge">
              <span className="stop sm" aria-hidden="true" />
              {t('SupportSection.eyebrow')}
            </span>
            <h2>
              {t('SupportSection.question')}
              <br />
              {t('SupportSection.title')}<span className="nowrap">{t('SupportSection.wave')}<i className="stop" aria-hidden="true" /></span>
            </h2>
            <p>
              {t('SupportSection.advice')}
            </p>
            <button
              type="button"
              className="btn btn-green"
              onClick={(e) => onOpenSos(e.currentTarget)}
            >
              {t('SupportSection.open')}
            </button>
          </div>
          <button
            type="button"
            className="sos-dot"
            aria-label={t('SupportSection.buttonLabel')}
            onClick={(e) => onOpenSos(e.currentTarget)}
          >
            <span>{t('SupportSection.craving')}<br />{' '}{t('SupportSection.now')}</span>{' '}
            <small>{t('SupportSection.pause')}</small>
          </button>
        </div>
      </div>
    </section>
  );
}
