import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { EMERGENCY_DETAILS } from '../content/siteContent';
import { format } from '../i18n/format';
import { t } from '../i18n/locale.ts';
import {
  INITIAL_SOS_TIMER_SECONDS,
  hydrateSosTimer,
  useSharedSosTimer,
} from '../model/sosTimer';
import { workspaceTabHref } from '../navigation';

export { INITIAL_SOS_TIMER_SECONDS };
const INHALE_MS = 4000;
const EXHALE_MS = 6000;

export type BreathPhase = 'idle' | 'inhale' | 'exhale' | 'paused';

interface SosExerciseProps {
  active?: boolean;
  personalReasons?: readonly string[];
  workspaceBasePath?: string;
  onNavigateWorkspace?: () => void;
  onStartActivity?: () => void;
  idPrefix?: string;
  showEmergencyDetails?: boolean;
  reasonsHeadingTag?: 'h2' | 'h3';
}

export function SosExercise({
  active = true,
  personalReasons,
  workspaceBasePath = '',
  onNavigateWorkspace,
  onStartActivity,
  idPrefix = '',
  showEmergencyDetails = true,
  reasonsHeadingTag = 'h3',
}: SosExerciseProps) {
  const ReasonsHeading = reasonsHeadingTag;
  const reactId = useId();
  const [breathPhase, setBreathPhase] = useState<BreathPhase>('idle');
  const breathTimerRef = useRef<number | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);

  const timer = useSharedSosTimer();

  const stopBreath = useCallback((phase: 'idle' | 'paused' = 'idle') => {
    if (breathTimerRef.current !== null) {
      window.clearTimeout(breathTimerRef.current);
      breathTimerRef.current = null;
    }
    setBreathPhase(phase);
  }, []);

  const scheduleBreathStep = useCallback((phase: 'inhale' | 'exhale') => {
    if (breathTimerRef.current !== null) {
      window.clearTimeout(breathTimerRef.current);
    }
    setBreathPhase(phase);
    const nextPhase = phase === 'inhale' ? 'exhale' : 'inhale';
    const delay = phase === 'inhale' ? INHALE_MS : EXHALE_MS;
    breathTimerRef.current = window.setTimeout(() => {
      scheduleBreathStep(nextPhase);
    }, delay);
  }, []);

  useEffect(() => {
    hydrateSosTimer();
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduceMotion(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!active) {
      stopBreath();
    }
  }, [active, stopBreath]);

  useEffect(() => () => stopBreath(), [stopBreath]);

  const handleStartBreath = () => {
    onStartActivity?.();
    scheduleBreathStep('inhale');
  };

  const handleStartTimer = () => {
    onStartActivity?.();
    timer.start();
  };

  const handlePauseTimer = () => {
    timer.pause();
  };

  const handleResetTimer = () => {
    timer.reset();
  };

  const isBreathing = breathPhase === 'inhale' || breathPhase === 'exhale';
  const breathLabel = {
    idle: t('SosDialog.ready'),
    inhale: t('SosDialog.inhale'),
    exhale: t('SosDialog.exhale'),
    paused: t('SosDialog.pause'),
  }[breathPhase];
  const breathTransition = reduceMotion
    ? '0s'
    : breathPhase === 'inhale'
      ? '4s'
      : breathPhase === 'exhale'
        ? '6s'
        : '4s';

  const makeId = (base: string) => (idPrefix ? `${idPrefix}-${base}` : base);
  const timerNoteText = timer.isDone ? t('SosDialog.timerDone') : '';

  return (
    <>
      <p className="d-lead">{t('SosDialog.breathing')}</p>

      <p className="sr-only" id={makeId('breathStatus')} role="status">
        {active && breathPhase !== 'idle' ? breathLabel : ''}
      </p>
      <div className="breath" aria-hidden="true">
        <div
          className={breathPhase === 'inhale' ? 'breath-dot is-in' : 'breath-dot'}
          id={makeId('breathCircle')}
          style={{ transitionDuration: breathTransition }}
        >
          {breathLabel}
        </div>
      </div>

      <div className="btns">
        <button
          type="button"
          className="btn btn-green"
          id={makeId('breathToggleBtn')}
          onClick={isBreathing ? () => stopBreath('paused') : handleStartBreath}
        >
          {isBreathing ? t('SosDialog.pauseBreathing') : t('SosDialog.startBreathing')}
        </button>
      </div>

      <div className="d-sec">
        <div className="note">{t('SosDialog.timer')}</div>
        <div className="timer tabular" role="timer" aria-label={t('SosDialog.timeLeft')} id={makeId('sosTimer')}>
          {format.timer(timer.remainingSec)}
        </div>
        <p className={timerNoteText ? 'status-ok' : 'sr-only'} id={makeId('timerNote')} role="status">
          {active ? timerNoteText : ''}
        </p>
        <div className="btns">
          <button
            type="button"
            className="btn btn-ink"
            id={timer.isRunning ? makeId('pauseTimerBtn') : makeId('startTimerBtn')}
            onClick={timer.isRunning ? handlePauseTimer : handleStartTimer}
          >
            {timer.isRunning
              ? t('SosDialog.pauseTimer')
              : timer.isPaused
                ? t('SosDialog.resume')
                : t('SosDialog.startTimer')}
          </button>
          <button
            type="button"
            className="btn"
            id={makeId('resetTimerBtn')}
            onClick={handleResetTimer}
            disabled={timer.status === 'idle'}
          >
            {t('SosDialog.reset')}
          </button>
        </div>
      </div>

      {personalReasons && (
        <div className="d-sec" data-reasons-block={reactId}>
          <ReasonsHeading className="d-subhead">{t('SosDialog.reasons')}</ReasonsHeading>
          {personalReasons.length > 0 && (
            <ul className="reasons" aria-label={t('SosDialog.reasonList')}>
              {personalReasons.map((reason, index) => (
                <li key={`${index}-${reason}`}>{reason}</li>
              ))}
            </ul>
          )}
          <a
            className="btn btn-compact"
            href={`${workspaceBasePath}${workspaceTabHref('settings')}`}
            onClick={onNavigateWorkspace}
          >
            {personalReasons.length ? t('SosDialog.editReasons') : t('SosDialog.addReason')}
          </a>
        </div>
      )}

      {showEmergencyDetails && (
        <details className="tune">
          <summary>{t('SosDialog.emergency')}</summary>
          <p className="note">{EMERGENCY_DETAILS}</p>
        </details>
      )}
    </>
  );
}
