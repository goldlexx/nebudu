import { TrackSwitch } from '../components/TrackSwitch';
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
          <p>
            Общие ориентиры по времени без неподтверждённых процентов и обещаний. Темп у каждого
            человека свой.
          </p>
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

        <p className="note recovery-note">
          Сроки являются общими ориентирами, а не индивидуальными медицинскими показателями.
          Материалы носят справочный характер и не заменяют консультацию врача.
        </p>

        <details className="tune recovery-sources">
          <summary>Источники</summary>
          <ul className="sources-list">
            {RECOVERY_SOURCES.map((source) => (
              <li key={source.label}>
                <a href={source.url} target="_blank" rel="noopener noreferrer">
                  {source.label}: {source.url}
                </a>
              </li>
            ))}
          </ul>
        </details>

        {track === 'drink' && (
          <div className="warning recovery-warning" id="recoveryAlcoholWarning">
            <strong>Предупреждение о безопасности:</strong> при длительном и регулярном употреблении
            алкоголя резкий самостоятельный отказ может вызвать тяжёлую абстиненцию. Обратитесь к
            врачу для безопасного сопровождения. При судорогах, галлюцинациях или спутанности
            сознания нужна экстренная помощь (112).
          </div>
        )}
      </div>
    </section>
  );
}
