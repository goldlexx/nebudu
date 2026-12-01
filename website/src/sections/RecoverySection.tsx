import { TrackSwitch } from '../components/TrackSwitch';
import { AlcoholSafety } from '../components/AlcoholSafety';
import { ExternalLink } from '../components/ExternalLink';
import { RECOVERY_DATA, RECOVERY_SOURCES, type TrackId } from '../content/siteContent';

interface RecoverySectionProps {
  track: TrackId;
  onTrackChange: (track: TrackId) => void;
  days: number;
}

export function RecoverySection({ track, onTrackChange, days }: RecoverySectionProps) {
  const items = RECOVERY_DATA[track];
  let nextMarked = false;

  return (
    <section className="section" id="recovery">
      <div className="container">
        <div className="section-head">
          <h2>
            Восстановление организма<i className="stop" aria-hidden="true" />
          </h2>
          <p>Темп восстановления у каждого свой.</p>
        </div>

        <div className="recovery-controls">
          <TrackSwitch
            track={track}
            onChange={onTrackChange}
            ariaLabel="Направление восстановления"
          />
          <span className="tag">Справочные ориентиры</span>
        </div>

        <ol className="path path--text" id="recoveryGrid">
          {items.map((item) => {
            const reached = days >= item.days;
            let itemClass = '';
            if (reached) {
              itemClass = 'reached';
            } else if (!nextMarked) {
              nextMarked = true;
              itemClass = 'next';
            }

            return (
              <li key={item.title} className={itemClass || undefined}>
                <span className="node" aria-hidden="true" />
                <strong>{item.title}</strong>
                <span className="meta">{item.text}</span>
              </li>
            );
          })}
        </ol>

        <details key={track} className="tune recovery-sources">
          <summary>Источники</summary>
          {track === 'drink' && (
            <p className="note">
              Через месяц в наблюдательном исследовании BMJ Open улучшились показатели давления и
              чувствительности к инсулину. Исследование не включало людей с алкогольной зависимостью.
              В исследовании Dry January участники сами оценивали изменения, в том числе сон.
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

        {track === 'drink' && <AlcoholSafety details />}
      </div>
    </section>
  );
}
