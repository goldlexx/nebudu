import { useState } from 'react';
import { DEFAULT_REASONS, type TrackId } from '../content/siteContent';
import { REASON_MAX_LENGTH } from '../model/personal';

export interface ReasonActionResult {
  ok: boolean;
  error?: string;
}

export interface PersonalReasonActions {
  onAddReason: (track: TrackId, text: string) => Promise<ReasonActionResult>;
  onUpdateReason: (track: TrackId, index: number, text: string) => Promise<ReasonActionResult>;
  onDeleteReason: (track: TrackId, index: number) => Promise<ReasonActionResult>;
}

interface PersonalReasonsProps extends PersonalReasonActions {
  track: TrackId;
  reasons: readonly string[];
  storageBlocked: boolean;
}

export function PersonalReasons({
  track,
  reasons,
  storageBlocked,
  onAddReason,
  onUpdateReason,
  onDeleteReason,
}: PersonalReasonsProps) {
  // Личные причины отказа
  const [newReason, setNewReason] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [reasonStatus, setReasonStatus] = useState<string | null>(null);

  const handleAddReasonSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReasonError(null);
    setReasonStatus(null);
    const res = await onAddReason(track, newReason);
    if (res.ok) {
      setNewReason('');
      setReasonStatus('Причина сохранена для этого направления.');
    } else {
      setReasonError(res.error ?? 'Не удалось сохранить причину.');
    }
  };

  const handleSaveEditReason = async (index: number) => {
    setReasonError(null);
    setReasonStatus(null);
    const res = await onUpdateReason(track, index, editingText);
    if (res.ok) {
      setEditingIndex(null);
      setEditingText('');
      setReasonStatus('Причина обновлена.');
    } else {
      setReasonError(res.error ?? 'Не удалось обновить причину.');
    }
  };

  const handleDeleteReasonItem = async (index: number) => {
    setReasonError(null);
    setReasonStatus(null);
    const res = await onDeleteReason(track, index);
    if (res.ok) {
      if (editingIndex === index) {
        setEditingIndex(null);
        setEditingText('');
      }
      setReasonStatus('Причина удалена.');
    } else {
      setReasonError(res.error ?? 'Не удалось удалить причину.');
    }
  };

  return (
    <section className="panel">
      <h2 className="panel-heading">Ваши причины</h2>

      {reasons.length === 0 ? (
        <div className="note" id="reasonsEmptyHint">
          <p>
            Для направления «{track === 'smoke' ? 'НЕ КУРЮ' : 'НЕ ПЬЮ'}» пока нет личных
            причин. Добавьте свою опору ниже.
          </p>
          <p style={{ marginTop: 4 }}>Примеры: {DEFAULT_REASONS.join(' · ')}</p>
        </div>
      ) : (
        <ul className="reasons" id="reasonsList" aria-label="Список ваших причин">
          {reasons.map((reason, index) => (
            <li key={`${index}-${reason}`}>
              {editingIndex === index ? (
                <div className="reason-form">
                  <label className="sr-only" htmlFor={`editReasonInput-${index}`}>
                    Изменить причину
                  </label>
                  <input
                    id={`editReasonInput-${index}`}
                    type="text"
                    maxLength={REASON_MAX_LENGTH}
                    value={editingText}
                    onChange={(e) => setEditingText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleSaveEditReason(index);
                      } else if (e.key === 'Escape') {
                        e.preventDefault();
                        e.stopPropagation();
                        setEditingIndex(null);
                        setEditingText('');
                        setReasonError(null);
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-green btn-xs"
                    onClick={() => void handleSaveEditReason(index)}
                    disabled={storageBlocked}
                  >
                    Сохранить
                  </button>
                  <button
                    type="button"
                    className="btn btn-xs"
                    onClick={() => {
                      setEditingIndex(null);
                      setEditingText('');
                      setReasonError(null);
                    }}
                  >
                    Отмена
                  </button>
                </div>
              ) : (
                <div className="reason-row">
                  <span className="reason-text">{reason}</span>
                  <span className="reason-actions">
                    <button
                      type="button"
                      className="btn btn-xs"
                      aria-label={`Изменить причину: ${reason}`}
                      disabled={storageBlocked}
                      onClick={() => {
                        setEditingIndex(index);
                        setEditingText(reason);
                        setReasonError(null);
                        setReasonStatus(null);
                      }}
                    >
                      Изменить
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs"
                      aria-label={`Удалить причину: ${reason}`}
                      disabled={storageBlocked}
                      onClick={() => void handleDeleteReasonItem(index)}
                    >
                      Удалить
                    </button>
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <form className="reason-form" id="reasonForm" onSubmit={handleAddReasonSubmit}>
        <label className="sr-only" htmlFor="reasonInput">
          Добавить свою причину
        </label>
        <input
          id="reasonInput"
          type="text"
          maxLength={REASON_MAX_LENGTH}
          value={newReason}
          placeholder="Добавить свою причину"
          disabled={storageBlocked}
          onChange={(e) => setNewReason(e.target.value)}
        />
        <button
          type="submit"
          className="btn btn-compact"
          id="addReasonBtn"
          disabled={storageBlocked}
        >
          Добавить
        </button>
      </form>

      {reasonError && (
        <p className="status-err" id="reasonError" role="alert">
          {reasonError}
        </p>
      )}
      {reasonStatus && (
        <p className="status-ok" id="reasonStatus" role="status">
          {reasonStatus}
        </p>
      )}
    </section>
  );
}
