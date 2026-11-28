import { useMemo, useRef, useState } from 'react';
import { TrackSwitch } from '../components/TrackSwitch';
import type { TrackId } from '../content/siteContent';
import { pluralizeDays, type DemoCalculation } from '../model/demo';

interface WorkspaceSectionProps {
  track: TrackId;
  onTrackChange: (track: TrackId) => void;
  demoCalc: DemoCalculation;
}

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const;

export function WorkspaceSection({ track, onTrackChange, demoCalc }: WorkspaceSectionProps) {
  const [activeTab, setActiveTab] = useState<'diary' | 'stats'>('diary');
  const [selectedAgo, setSelectedAgo] = useState(0);
  const [mood, setMood] = useState<'good' | 'hard' | 'slip'>('good');
  const tabDiaryRef = useRef<HTMLButtonElement>(null);
  const tabStatsRef = useRef<HTMLButtonElement>(null);

  const cells = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const monOffset = (today.getDay() + 6) % 7;
    const start = new Date(today);
    start.setDate(today.getDate() - monOffset - 28);
    return Array.from({ length: 35 }, (_, i) => {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      const ago = Math.round((today.getTime() - date.getTime()) / 864e5);
      return { date, ago, key: date.toISOString().slice(0, 10) };
    });
  }, []);

  const selectedDate = cells.find((c) => c.ago === selectedAgo)?.date ?? cells[0].date;
  const selectedLabel = selectedDate.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    weekday: 'short',
  });

  const handleTabKeyDown = (tab: 'diary' | 'stats', key: string) => {
    if (key !== 'ArrowRight' && key !== 'ArrowLeft') return;
    const next = tab === 'diary' ? 'stats' : 'diary';
    setActiveTab(next);
    (next === 'diary' ? tabDiaryRef : tabStatsRef).current?.focus();
  };

  return (
    <section className="section" id="workspace">
      <div className="container">
        <div className="ws-head">
          <div className="ws-head-copy">
            <span className="tag">Ваши данные на этом устройстве</span>
            <h2>
              Личное пространство<i className="stop" aria-hidden="true" />
            </h2>
            <p className="lead">
              Дневник, календарь и отметки пути для выбранного направления. Тяжёлые дни и срывы не
              стирают ваш опыт.
            </p>
            <TrackSwitch
              track={track}
              onChange={onTrackChange}
              ariaLabel="Направление личного пространства"
            />
          </div>

          <div className="tabs" role="tablist" aria-label="Разделы личного пространства">
            <button
              ref={tabDiaryRef}
              type="button"
              role="tab"
              id="tabDiary"
              aria-selected={activeTab === 'diary'}
              aria-controls="panelDiary"
              tabIndex={activeTab === 'diary' ? 0 : -1}
              onClick={() => setActiveTab('diary')}
              onKeyDown={(e) => handleTabKeyDown('diary', e.key)}
            >
              Дневник и календарь
            </button>
            <button
              ref={tabStatsRef}
              type="button"
              role="tab"
              id="tabStats"
              aria-selected={activeTab === 'stats'}
              aria-controls="panelStats"
              tabIndex={activeTab === 'stats' ? 0 : -1}
              onClick={() => setActiveTab('stats')}
              onKeyDown={(e) => handleTabKeyDown('stats', e.key)}
            >
              Отметки пути
            </button>
          </div>
        </div>

        <div
          id="panelDiary"
          role="tabpanel"
          aria-labelledby="tabDiary"
          className={activeTab === 'diary' ? 'ws-grid' : 'ws-grid hidden'}
        >
          <form className="panel" onSubmit={(e) => e.preventDefault()}>
            <div>
              <h3>{selectedLabel}</h3>
              <p className="note">
                Новое пространство пока пустое. Сохранение записей и личный счётчик будут
                подключены на следующих этапах.
              </p>
            </div>
            <div className="moods" role="group" aria-label="Как прошёл день">
              <button
                type="button"
                className="mood"
                aria-pressed={mood === 'good'}
                onClick={() => setMood('good')}
              >
                <span className="sd good" aria-hidden="true" />
                Всё спокойно
              </button>
              <button
                type="button"
                className="mood"
                aria-pressed={mood === 'hard'}
                onClick={() => setMood('hard')}
              >
                <span className="sd hard" aria-hidden="true" />
                Было тяжело, но вы справились
              </button>
              <button
                type="button"
                className="mood"
                aria-pressed={mood === 'slip'}
                onClick={() => setMood('slip')}
              >
                <span className="sd slip" aria-hidden="true" />
                Был срыв
              </button>
            </div>
            <label className="field">
              Что помогло или что вы заметили
              <textarea
                maxLength={240}
                placeholder="Например: прогулялись после ужина, выпили воды"
              />
            </label>
            <button type="submit" className="btn btn-ink" disabled>
              Сохранение появится в следующем этапе
            </button>
            <p className="note" role="status">
              Если случился срыв — это не обнуляет всё, что вы уже прошли. Можно продолжить с
              любого момента.
            </p>
          </form>

          <div className="panel">
            <div className="panel-top">
              <h3>Календарь за 5 недель</h3>
              <span className="tag" id="workspaceTrackTag">
                {track === 'smoke' ? 'НЕ КУРЮ' : 'НЕ ПЬЮ'}
              </span>
            </div>
            <div className="cal" role="group" aria-label="Календарь отметок">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="cal-wd">
                  {wd}
                </div>
              ))}
              {cells.map((cell) => (
                <button
                  key={cell.key}
                  type="button"
                  className="cal-day"
                  aria-pressed={selectedAgo === cell.ago}
                  aria-current={cell.ago === 0 ? 'date' : undefined}
                  disabled={cell.ago < 0}
                  aria-label={cell.date.toLocaleDateString('ru-RU', {
                    day: 'numeric',
                    month: 'long',
                  })}
                  onClick={() => setSelectedAgo(cell.ago)}
                >
                  {cell.date.getDate()}
                </button>
              ))}
            </div>
            <div className="legend" aria-label="Обозначения календаря">
              <span>
                <i className="sd good" aria-hidden="true" />
                Спокойно
              </span>
              <span>
                <i className="sd hard" aria-hidden="true" />
                Было трудно
              </span>
              <span>
                <i className="sd slip" aria-hidden="true" />
                Срыв — часть пути
              </span>
              <span>
                <i className="sd" aria-hidden="true" />
                Без записи
              </span>
            </div>
          </div>
        </div>

        <div
          id="panelStats"
          role="tabpanel"
          aria-labelledby="tabStats"
          aria-label="Отметки пути (демонстрация по примеру счётчика)"
          className={activeTab === 'stats' ? '' : 'hidden'}
        >
          <div className="panel">
            <div className="panel-top">
              <div>
                <div className="recovery-controls" style={{ marginBottom: 8 }}>
                  <span className="demo-caption">Демонстрация · пример данных</span>
                  <span className="tag">{track === 'smoke' ? 'НЕ КУРЮ' : 'НЕ ПЬЮ'}</span>
                </div>
                <h3>Отметки пути</h3>
                <p className="note">
                  Открываются по сроку из демонстрационного счётчика в начале страницы и не
                  сохраняются. Личные отметки появятся после настройки своего счётчика.
                </p>
              </div>
              <span className="tag tabular" id="unlockedSummary">
                Открыто в примере: {demoCalc.unlockedCount} из {demoCalc.milestones.length}
              </span>
            </div>
            <ol className="path" id="achievementsPath" aria-label="Демонстрационные отметки пути">
              {demoCalc.milestones.map((milestone) => {
                const itemClass = milestone.reached
                  ? 'reached'
                  : milestone.isNext
                    ? 'next'
                    : undefined;
                return (
                  <li key={milestone.days} className={itemClass}>
                    <span className="node" aria-hidden="true" />
                    <strong>{milestone.label}</strong>
                    <span className="meta">
                      {milestone.reached
                        ? 'Достигнуто'
                        : `Ещё ${milestone.remainingDays} ${pluralizeDays(milestone.remainingDays)}`}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
