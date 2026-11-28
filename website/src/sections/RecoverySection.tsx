import { TrackSwitch } from '../components/TrackSwitch';
import { RECOVERY_DATA, type TrackId } from '../content/siteContent';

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
          <span className="tag">Справочный статус · материалы на проверке</span>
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
          Материалы носят справочный характер и не заменяют консультацию врача. Отметка шагов
          ориентируется на выбранный срок в примере.
        </p>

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
