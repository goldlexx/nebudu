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
            Восстановление организма<i className="stop" aria-hidden="true" />
          </h2>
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
          {RECOVERY_DATA[track].map((item) => (
            <li key={item.title}>
              <span className="node" aria-hidden="true" />
              <strong>{item.title}</strong>
              <span className="meta">{item.text}</span>
            </li>
          ))}
        </ol>

        <details key={track} className="tune recovery-sources">
          <summary>О сроках и источниках</summary>
          <p className="note">
            Сроки ориентировочные. Изменения и темп восстановления зависят от состояния здоровья
            и отличаются у каждого человека.
          </p>
          {track === 'drink' && (
            <p className="note">
              Данные о печени относятся к раннему накоплению жира. В месячном наблюдательном
              исследовании давления и чувствительности к инсулину не участвовали люди
              с алкогольной зависимостью или известной болезнью печени. В исследованиях внимания
              и памяти разные способности восстанавливались с разной скоростью.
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
    </section>
  );
}
