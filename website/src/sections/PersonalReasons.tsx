import { useState } from 'react';
import { DEFAULT_REASONS, type TrackId } from '../content/siteContent';
import { REASON_MAX_LENGTH } from '../model/personal';
import type { StorageMeta } from '../storage/personalDb';

export interface ReasonActionResult {
  ok: boolean;
  conflict?: boolean;
  error?: string;
}

export interface ReasonTarget {
  index: number;
  reasons: readonly string[];
  meta: StorageMeta;
}

export interface PersonalReasonActions {
  onAddReason: (track: TrackId, text: string) => Promise<ReasonActionResult>;
  onUpdateReason: (track: TrackId, target: ReasonTarget, text: string) => Promise<ReasonActionResult>;
  onDeleteReason: (track: TrackId, target: ReasonTarget) => Promise<ReasonActionResult>;
}

interface PersonalReasonsProps extends PersonalReasonActions {
  track: TrackId;
  reasons: readonly string[];
  storageMeta: StorageMeta;
  storageBlocked: boolean;
}

export function PersonalReasons({
  track,
  reasons,
  storageMeta,
  storageBlocked,
  onAddReason,
  onUpdateReason,
  onDeleteReason,
}: PersonalReasonsProps) {
  // Личные причины отказа
  const [newReason, setNewReason] = useState('');
  const [editing, setEditing] = useState<ReasonTarget | null>(null);
  const [editingText, setEditingText] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [errorField, setErrorField] = useState<'add' | 'edit' | null>(null);
  const [reasonStatus, setReasonStatus] = useState<string | null>(null);

  const handleAddReasonSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (storageBlocked || !newReason.trim()) return;
    setReasonError(null);
    setReasonStatus(null);
    const res = await onAddReason(track, newReason);
    if (res.ok) {
      setNewReason('');
      setReasonStatus('Причина сохранена для этого направления.');
    } else {
      setErrorField('add');
      setReasonError(res.error ?? 'Не удалось сохранить причину.');
    }
  };

  const cancelEdit = () => {
    setEditing(null);
    setEditingText('');
    setReasonError(null);
  };

  const handleSaveEditReason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || storageBlocked || !editingText.trim()) return;
    setReasonError(null);
    setReasonStatus(null);
    const res = await onUpdateReason(track, editing, editingText);
    if (res.ok) {
      cancelEdit();
      setReasonStatus('Причина обновлена.');
    } else {
      setErrorField('edit');
      setReasonError(
        res.conflict
          ? 'Данные изменились после начала редактирования. Черновик остался в поле. Скопируйте его и откройте нужную причину заново.'
          : res.error ?? 'Не удалось обновить причину.',
      );
    }
  };

  const handleDeleteReasonItem = async (index: number) => {
    setErrorField(null);
    setReasonError(null);
    setReasonStatus(null);
    const res = await onDeleteReason(track, { index, reasons, meta: storageMeta });
    if (res.ok) {
      setReasonStatus('Причина удалена.');
    } else {
      setReasonError(res.error ?? 'Не удалось удалить причину.');
    }
  };

  const editInline = editing?.meta.revision === storageMeta.revision &&
    editing.meta.resetEpoch === storageMeta.resetEpoch;
  const editForm = editing && (
    <form className="reason-form" onSubmit={handleSaveEditReason}>
      <label className="sr-only" htmlFor="editReasonInput">Изменить причину</label>
      <input
        id="editReasonInput"
        type="text"
        maxLength={REASON_MAX_LENGTH}
        value={editingText}
        aria-invalid={reasonError && errorField === 'edit' ? true : undefined}
        aria-describedby={reasonError && errorField === 'edit' ? 'reasonError' : undefined}
        onChange={(e) => {
          setEditingText(e.target.value);
          setReasonError(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            cancelEdit();
          }
        }}
      />
      <button type="submit" className="btn btn-green btn-xs" disabled={storageBlocked || !editingText.trim()}>
        Сохранить
      </button>
      <button type="button" className="btn btn-xs" onClick={cancelEdit}>Отмена</button>
    </form>
  );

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
              {editInline && editing.index === index ? (
                editForm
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
                        setEditing({ index, reasons, meta: storageMeta });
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

      {editing && !editInline && (
        <div>
          <p className="note">Черновик для причины «{editing.reasons[editing.index]}»</p>
          {editForm}
        </div>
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
          placeholder="Новая причина"
          disabled={storageBlocked}
          aria-invalid={reasonError && errorField === 'add' ? true : undefined}
          aria-describedby={reasonError && errorField === 'add' ? 'reasonError' : undefined}
          onChange={(e) => {
            setNewReason(e.target.value);
            setReasonError(null);
          }}
        />
        <button
          type="submit"
          className="btn btn-compact"
          id="addReasonBtn"
          disabled={storageBlocked || !newReason.trim()}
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
