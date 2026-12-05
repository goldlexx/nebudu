import { t } from '../i18n/locale.ts';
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
      setReasonStatus(t('PersonalReasons.saved'));
    } else {
      setErrorField('add');
      setReasonError(res.error ?? t('PersonalReasons.saveFailed'));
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
      setReasonStatus(t('PersonalReasons.updated'));
    } else {
      setErrorField('edit');
      setReasonError(
        res.conflict
          ? t('PersonalReasons.conflict')
          : res.error ?? t('PersonalReasons.updateFailed'),
      );
    }
  };

  const handleDeleteReasonItem = async (index: number) => {
    setErrorField(null);
    setReasonError(null);
    setReasonStatus(null);
    const res = await onDeleteReason(track, { index, reasons, meta: storageMeta });
    if (res.ok) {
      setReasonStatus(t('PersonalReasons.deleted'));
    } else {
      setReasonError(res.error ?? t('PersonalReasons.deleteFailed'));
    }
  };

  const editInline = editing?.meta.revision === storageMeta.revision &&
    editing.meta.resetEpoch === storageMeta.resetEpoch;
  const editForm = editing && (
    <form className="reason-form" onSubmit={handleSaveEditReason}>
      <label className="sr-only" htmlFor="editReasonInput">{t('PersonalReasons.editHeading')}</label>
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
        {t('PersonalReasons.save')}
      </button>
      <button type="button" className="btn btn-xs" onClick={cancelEdit}>{t('PersonalReasons.cancel')}</button>
    </form>
  );

  return (
    <section className="panel">
      <h2 className="panel-heading">{t('PersonalReasons.title')}</h2>

      {reasons.length === 0 ? (
        <div className="note" id="reasonsEmptyHint">
          <p>
            {t('PersonalReasons.empty', { track: t(track === 'smoke' ? 'siteContent.smoke' : 'siteContent.drink') })}
          </p>
          <p style={{ marginTop: 4 }}>{t('PersonalReasons.examples')}{DEFAULT_REASONS.join(' · ')}</p>
        </div>
      ) : (
        <ul className="reasons" id="reasonsList" aria-label={t('PersonalReasons.list')}>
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
                      aria-label={t('PersonalReasons.editLabel', { reason })}
                      disabled={storageBlocked}
                      onClick={() => {
                        setEditing({ index, reasons, meta: storageMeta });
                        setEditingText(reason);
                        setReasonError(null);
                        setReasonStatus(null);
                      }}
                    >
                      {t('PersonalReasons.edit')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-xs"
                      aria-label={t('PersonalReasons.deleteLabel', { reason })}
                      disabled={storageBlocked}
                      onClick={() => void handleDeleteReasonItem(index)}
                    >
                      {t('PersonalReasons.delete')}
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
          <p className="note">{t('PersonalReasons.draft', { reason: editing.reasons[editing.index] })}</p>
          {editForm}
        </div>
      )}

      <form className="reason-form" id="reasonForm" onSubmit={handleAddReasonSubmit}>
        <label className="sr-only" htmlFor="reasonInput">
          {t('PersonalReasons.addHeading')}
        </label>
        <input
          id="reasonInput"
          type="text"
          maxLength={REASON_MAX_LENGTH}
          value={newReason}
          placeholder={t('PersonalReasons.newReason')}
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
          {t('PersonalReasons.add')}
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
