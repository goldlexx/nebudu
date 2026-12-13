import { getCurrentLanguage, t } from '../i18n/locale.ts';
import { ruLandingPages } from '../i18n/paths';
interface SupportSectionProps {
  onOpenSos: (trigger: HTMLElement) => void;
}

export function SupportSection({ onOpenSos }: SupportSectionProps) {
  const isRu = getCurrentLanguage() === 'ru';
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
              aria-haspopup="dialog"
              onClick={(e) => onOpenSos(e.currentTarget)}
            >
              {t('SupportSection.open')}
            </button>
            {isRu && (
              <p className="section-more section-more--dark">
                <a href={ruLandingPages.tyaga}>Подробная инструкция: что делать при тяге</a>
              </p>
            )}
          </div>
          <button
            type="button"
            className="sos-dot"
            aria-haspopup="dialog"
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
