import { useCallback, useEffect, useRef, useState } from 'react';
import { TrackSwitch } from '../components/TrackSwitch';
import { DEFAULT_REASONS, type TrackId } from '../content/siteContent';
import { REASON_MAX_LENGTH } from '../model/personal';

export interface ReasonActionResult {
  ok: boolean;
  error?: string;
}

interface SosDialogProps {
  open: boolean;
  onClose: () => void;
  track: TrackId;
  onTrackChange: (track: TrackId) => void;
  reasons: readonly string[];
  storageBlocked: boolean;
  storageError: string | null;
  onAddReason: (track: TrackId, text: string) => Promise<ReasonActionResult>;
  onUpdateReason: (track: TrackId, index: number, text: string) => Promise<ReasonActionResult>;
  onDeleteReason: (track: TrackId, index: number) => Promise<ReasonActionResult>;
}

const INITIAL_TIMER_SECONDS = 300;
const INHALE_MS = 4000;
const EXHALE_MS = 6000;

type BreathPhase = 'idle' | 'inhale' | 'exhale';

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function SosDialog({
  open,
  onClose,
  track,
  onTrackChange,
  reasons,
  storageBlocked,
  storageError,
  onAddReason,
  onUpdateReason,
  onDeleteReason,
}: SosDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Дыхание 4 с вдох / 6 с выдох
  const [breathPhase, setBreathPhase] = useState<BreathPhase>('idle');
  const breathTimerRef = useRef<number | null>(null);
  const [reduceMotion, setReduceMotion] = useState<boolean>(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  // 5-минутный таймер отсрочки по конечному timestamp
  const [remainingSec, setRemainingSec] = useState(INITIAL_TIMER_SECONDS);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerNote, setTimerNote] = useState('');
  const timerEndMsRef = useRef<number | null>(null);

  // Личные причины отказа
  const [newReason, setNewReason] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [reasonStatus, setReasonStatus] = useState<string | null>(null);

  const stopBreath = useCallback(() => {
    if (breathTimerRef.current !== null) {
      window.clearTimeout(breathTimerRef.current);
      breathTimerRef.current = null;
    }
    setBreathPhase('idle');
  }, []);

  const scheduleBreathStep = useCallback(
    (phase: 'inhale' | 'exhale') => {
      if (breathTimerRef.current !== null) {
        window.clearTimeout(breathTimerRef.current);
      }
      setBreathPhase(phase);
      const nextPhase = phase === 'inhale' ? 'exhale' : 'inhale';
      const delay = phase === 'inhale' ? INHALE_MS : EXHALE_MS;
      breathTimerRef.current = window.setTimeout(() => {
        scheduleBreathStep(nextPhase);
      }, delay);
    },
    [],
  );

  const stopTimer = useCallback(() => {
    timerEndMsRef.current = null;
    setTimerRunning(false);
  }, []);

  const syncTimerFromEnd = useCallback(() => {
    if (timerEndMsRef.current === null) return;
    const nextRemaining = Math.max(0, Math.ceil((timerEndMsRef.current - Date.now()) / 1000));
    setRemainingSec(nextRemaining);
    if (nextRemaining === 0) {
      timerEndMsRef.current = null;
      setTimerRunning(false);
      setTimerNote('Пять минут прошли. Как вы себя чувствуете?');
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduceMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }

    if (!open) {
      stopBreath();
      stopTimer();
      setEditingIndex(null);
      setReasonError(null);
      setReasonStatus(null);
    }
  }, [open, stopBreath, stopTimer]);

  // Сброс режима редактирования при переключении направления
  useEffect(() => {
    setEditingIndex(null);
    setEditingText('');
    setReasonError(null);
    setReasonStatus(null);
  }, [track]);

  // Пересчёт 5-минутного таймера и при возврате из фонового режима
  useEffect(() => {
    if (!timerRunning) return;

    syncTimerFromEnd();
    const interval = window.setInterval(syncTimerFromEnd, 250);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncTimerFromEnd();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', syncTimerFromEnd);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', syncTimerFromEnd);
    };
  }, [timerRunning, syncTimerFromEnd]);

  // Очистка таймаута дыхания при размонтировании
  useEffect(() => () => stopBreath(), [stopBreath]);

  const handleStartTimer = () => {
    setTimerNote('');
    const baseSec = remainingSec <= 0 ? INITIAL_TIMER_SECONDS : remainingSec;
    setRemainingSec(baseSec);
    timerEndMsRef.current = Date.now() + baseSec * 1000;
    setTimerRunning(true);
  };

  const handlePauseTimer = () => {
    syncTimerFromEnd();
    stopTimer();
  };

  const handleResetTimer = () => {
    stopTimer();
    setRemainingSec(INITIAL_TIMER_SECONDS);
    setTimerNote('');
  };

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

  const breathLabel =
    breathPhase === 'inhale' ? 'Вдох' : breathPhase === 'exhale' ? 'Выдох' : 'Готовы?';
  const breathTransition = reduceMotion
    ? '0s'
    : breathPhase === 'inhale'
      ? '4s'
      : breathPhase === 'exhale'
        ? '6s'
        : '4s';

  return (
    <dialog
      ref={dialogRef}
      id="sosDialog"
      aria-labelledby="sosTitle"
      onCancel={(e) => {
        e.preventDefault();
        if (editingIndex !== null) {
          setEditingIndex(null);
          setEditingText('');
          setReasonError(null);
          return;
        }
        onClose();
      }}
      onClick={(e) => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        const rect = dialog.getBoundingClientRect();
        const outside =
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom;
        if (outside) onClose();
      }}
    >
      <div className="d-head">
        <h3 id="sosTitle">
          Один момент за раз<i className="stop" aria-hidden="true" />
        </h3>
        <button
          type="button"
          className="btn btn-round"
          id="closeSos"
          aria-label="Закрыть окно"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div className="d-body">
        <p className="d-lead">
          Попробуйте мягкий вдох на 4 секунды и спокойный выдох на 6 секунд. Не задерживайте
          дыхание; остановитесь, если почувствуете головокружение.
        </p>

        <div className="breath">
          <div
            className={breathPhase === 'inhale' ? 'breath-dot is-in' : 'breath-dot'}
            id="breathCircle"
            aria-live="polite"
            style={{ transitionDuration: breathTransition }}
          >
            {breathLabel}
          </div>
        </div>

        <div className="btns">
          <button
            type="button"
            className="btn btn-green"
            id="startBreathBtn"
            onClick={() => scheduleBreathStep('inhale')}
          >
            Начать дыхание
          </button>
          <button
            type="button"
            className="btn"
            id="stopBreathBtn"
            onClick={stopBreath}
            disabled={breathPhase === 'idle'}
          >
            Пауза
          </button>
        </div>

        <div className="d-sec">
          <div className="note">Таймер отсрочки, 5 минут</div>
          <div className="timer tabular" id="sosTimer">
            {formatCountdown(remainingSec)}
          </div>
          {timerNote && (
            <p className="status-ok" id="timerNote" role="status">
              {timerNote}
            </p>
          )}
          <div className="btns">
            {!timerRunning ? (
              <button
                type="button"
                className="btn btn-ink"
                id="startTimerBtn"
                onClick={handleStartTimer}
              >
                {remainingSec > 0 && remainingSec < INITIAL_TIMER_SECONDS
                  ? 'Продолжить'
                  : 'Запустить 5 минут'}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-ink"
                id="pauseTimerBtn"
                onClick={handlePauseTimer}
              >
                Пауза
              </button>
            )}
            <button
              type="button"
              className="btn"
              id="resetTimerBtn"
              onClick={handleResetTimer}
            >
              Сбросить
            </button>
          </div>
        </div>

        <div className="d-sec">
          <div className="panel-top">
            <h3 className="d-subhead">Ваши причины</h3>
            <TrackSwitch
              track={track}
              onChange={onTrackChange}
              ariaLabel="Направление для личных причин"
            />
          </div>

          {storageBlocked && storageError && (
            <p className="status-err" role="alert">
              {storageError}
            </p>
          )}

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
        </div>

        <div className="warning">
          При судорогах, галлюцинациях, сильной спутанности сознания или угрозе жизни немедленно
          обратитесь за экстренной медицинской помощью (112).
        </div>
      </div>
    </dialog>
  );
}
