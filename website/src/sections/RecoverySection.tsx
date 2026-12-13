import { t } from '../i18n/locale.ts';
import { metrica } from '../metrica';
import { useState } from 'react';
import { TrackSwitch } from '../components/TrackSwitch';
import { ExternalLink } from '../components/ExternalLink';
import { RECOVERY_DATA, RECOVERY_SOURCES, type TrackId } from '../content/siteContent';

interface RecoverySectionProps {
  track: TrackId;
  onTrackChange: (track: TrackId) => void;
}

export function RecoverySection({ track, onTrackChange }: RecoverySectionProps) {
  return (
    <section className="section" id="recovery">
      <div className="container">
        <div className="section-head">
          <h2>
            {t('RecoverySection.title')}<span className="nowrap">{t('RecoverySection.body')}<i className="stop" aria-hidden="true" /></span>
          </h2>
        </div>

        <div className="recovery-controls">
          <TrackSwitch
            track={track}
            onChange={onTrackChange}
            ariaLabel={t('RecoverySection.direction')}
          />
        </div>

        <RecoveryTimeline key="smoke" track="smoke" active={track === 'smoke'} />
        <RecoveryTimeline key="drink" track="drink" active={track === 'drink'} />
      </div>
    </section>
  );
}

function RecoveryTimeline({ track, active }: { track: TrackId; active: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const gridId = track === 'smoke' ? 'recoveryGrid' : 'recoveryGridDrink';

  return (
    <div hidden={!active}>
      <ol className="path path--text" id={gridId} role="list">
        {RECOVERY_DATA[track].map((item, index) => (
          <li key={item.title} hidden={!expanded && index >= 3}>
            <span className="node" aria-hidden="true" />
            <strong>{item.title}</strong>
            <span className="meta">{item.text}</span>
          </li>
        ))}
      </ol>

      <p className="note recovery-note">{t('RecoverySection.caveat')}</p>
      <button
        type="button"
        className="btn btn-compact recovery-toggle"
        aria-expanded={expanded}
        aria-controls={gridId}
        onClick={(event) => {
          setExpanded(!expanded);
          if (!expanded) metrica?.goal('recovery_expand');
          if (expanded) {
            const button = event.currentTarget;
            requestAnimationFrame(() => {
              button.scrollIntoView({ block: 'nearest', behavior: 'instant' });
              const headerBottom = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
              const top = button.getBoundingClientRect().top;
              if (headerBottom > 0 && top < headerBottom + 16) {
                window.scrollBy({ top: top - (headerBottom + 16), behavior: 'instant' });
              }
            });
          }
        }}
      >
        {expanded ? t('RecoverySection.collapse') : t('RecoverySection.allStages')}
      </button>

      <details className="tune recovery-sources">
        <summary>{t('RecoverySection.sources')}</summary>
        {track === 'drink' && (
          <p className="note">
            {t('RecoverySection.alcoholStudy')}
          </p>
        )}
        <ul className="sources-list">
          {RECOVERY_SOURCES[track].map((source) => (
            <li key={source.label}>
              <ExternalLink href={source.url}>{source.label}</ExternalLink>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
