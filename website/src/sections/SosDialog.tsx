import { useCallback, useEffect, useRef, useState } from 'react';
import { workspaceTabHref } from '../navigation';
import { EMERGENCY_DETAILS, EMERGENCY_HELP } from '../content/siteContent';

interface SosDialogProps {
  open: boolean;
  onClose: () => void;
  personalReasons?: readonly string[];
}

const INITIAL_TIMER_SECONDS = 300;
const INHALE_MS = 4000;
const EXHALE_MS = 6000;

type BreathPhase = 'idle' | 'inhale' | 'exhale' | 'paused';

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function SosDialog({
  open,
  onClose,
  personalReasons,
}: SosDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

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

  const stopBreath = useCallback((phase: 'idle' | 'paused' = 'idle') => {
    if (breathTimerRef.current !== null) {
      window.clearTimeout(breathTimerRef.current);
      breathTimerRef.current = null;
    }
    setBreathPhase(phase);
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
      if (bodyRef.current) bodyRef.current.scrollTop = 0;
    } else if (!open && dialog.open) {
      dialog.close();
    }

    if (!open) {
      stopBreath();
      syncTimerFromEnd();
      stopTimer();
    }
  }, [open, stopBreath, stopTimer, syncTimerFromEnd]);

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

  const isBreathing = breathPhase === 'inhale' || breathPhase === 'exhale';
  const breathLabel = { idle: 'Готовы?', inhale: 'Вдох', exhale: 'Выдох', paused: 'Пауза' }[breathPhase];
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
        onClose();
      }}
      onClick={(e) => {
        const dialog = dialogRef.current;
        if (!dialog || e.target !== dialog) return;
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
          Один момент за <span>раз<i className="stop" aria-hidden="true" /></span>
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
      <div className="d-body" ref={bodyRef}>
        <p className="d-lead">
          Мягкий вдох на 4 секунды, спокойный выдох на 6. Дышите без задержек.
          Если закружится голова, остановитесь.
        </p>

        <p className="sr-only" id="breathStatus" role="status">
          {open && breathPhase !== 'idle' ? breathLabel : ''}
        </p>
        <div className="breath" aria-hidden="true">
          <div
            className={breathPhase === 'inhale' ? 'breath-dot is-in' : 'breath-dot'}
            id="breathCircle"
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
            disabled={isBreathing}
          >
            Начать дыхание
          </button>
          <button
            type="button"
            className="btn"
            id="stopBreathBtn"
            onClick={() => stopBreath('paused')}
            disabled={!isBreathing}
          >
            Пауза
          </button>
        </div>

        <div className="d-sec">
          <div className="note">Таймер отсрочки, 5 минут</div>
          <div className="timer tabular" role="timer" aria-label="Оставшееся время" id="sosTimer">
            {formatCountdown(remainingSec)}
          </div>
          <p className={timerNote ? 'status-ok' : 'sr-only'} id="timerNote" role="status">
            {timerNote}
          </p>
          <div className="btns">
            <button
              type="button"
              className="btn btn-ink"
              id={timerRunning ? 'pauseTimerBtn' : 'startTimerBtn'}
              onClick={timerRunning ? handlePauseTimer : handleStartTimer}
            >
              {timerRunning
                ? 'Пауза'
                : remainingSec > 0 && remainingSec < INITIAL_TIMER_SECONDS
                  ? 'Продолжить'
                  : 'Запустить 5 минут'}
            </button>
            <button
              type="button"
              className="btn"
              id="resetTimerBtn"
              onClick={handleResetTimer}
              disabled={!timerRunning && remainingSec === INITIAL_TIMER_SECONDS}
            >
              Сбросить
            </button>
          </div>
        </div>

        {personalReasons && (
          <div className="d-sec">
            <h3 className="d-subhead">Ваши причины</h3>
            {personalReasons.length > 0 && (
              <ul className="reasons" aria-label="Список ваших причин">
                {personalReasons.map((reason, index) => (
                  <li key={`${index}-${reason}`}>{reason}</li>
                ))}
              </ul>
            )}
            <a className="btn btn-compact" href={workspaceTabHref('settings')} onClick={onClose}>
              {personalReasons.length ? 'Изменить причины в настройках' : 'Добавить причину в настройках'}
            </a>
          </div>
        )}

        <details className="tune">
          <summary>Важная информация</summary>
          <p className="note">{EMERGENCY_DETAILS}</p>
        </details>
      </div>
      <p className="note d-emergency">{EMERGENCY_HELP}</p>
    </dialog>
  );
}
