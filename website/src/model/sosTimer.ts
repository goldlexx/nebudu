import { useSyncExternalStore } from 'react';

export const INITIAL_SOS_TIMER_SECONDS = 300;
const SOS_TIMER_STORAGE_KEY = 'nebudu.sos-timer.v1';

export type SosTimerStatus = 'idle' | 'running' | 'paused' | 'done';

export interface SosTimerState {
  status: SosTimerStatus;
  endMs: number | null;
  remainingSec: number;
}

const INITIAL_STATE: SosTimerState = {
  status: 'idle',
  endMs: null,
  remainingSec: INITIAL_SOS_TIMER_SECONDS,
};

export function createInitialSosTimerState(): SosTimerState {
  return { ...INITIAL_STATE };
}

export function syncSosTimerState(state: SosTimerState, nowMs: number): SosTimerState {
  if (state.status !== 'running' || state.endMs === null) {
    return state;
  }
  const nextRemaining = Math.max(0, Math.ceil((state.endMs - nowMs) / 1000));
  if (nextRemaining === 0) {
    return { status: 'done', endMs: null, remainingSec: 0 };
  }
  if (nextRemaining === state.remainingSec) {
    return state;
  }
  return { status: 'running', endMs: state.endMs, remainingSec: nextRemaining };
}

export function startSosTimerState(state: SosTimerState, nowMs: number): SosTimerState {
  const synced = syncSosTimerState(state, nowMs);
  const baseSec = synced.remainingSec > 0 && synced.remainingSec <= INITIAL_SOS_TIMER_SECONDS
    ? synced.remainingSec
    : INITIAL_SOS_TIMER_SECONDS;
  return {
    status: 'running',
    endMs: nowMs + baseSec * 1000,
    remainingSec: baseSec,
  };
}

export function pauseSosTimerState(state: SosTimerState, nowMs: number): SosTimerState {
  const synced = syncSosTimerState(state, nowMs);
  if (synced.status !== 'running') return synced;
  return {
    status: 'paused',
    endMs: null,
    remainingSec: synced.remainingSec,
  };
}

export function resetSosTimerState(): SosTimerState {
  return createInitialSosTimerState();
}

export function serializeSosTimerState(state: SosTimerState): string {
  return JSON.stringify(state);
}

export function parseSosTimerState(raw: string | null, nowMs: number): SosTimerState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SosTimerState>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.status === 'idle') return createInitialSosTimerState();
    if (parsed.status === 'done') return { status: 'done', endMs: null, remainingSec: 0 };
    if (
      parsed.status === 'paused' &&
      typeof parsed.remainingSec === 'number' &&
      Number.isInteger(parsed.remainingSec) &&
      parsed.remainingSec > 0 &&
      parsed.remainingSec <= INITIAL_SOS_TIMER_SECONDS
    ) {
      return { status: 'paused', endMs: null, remainingSec: parsed.remainingSec };
    }
    if (
      parsed.status === 'running' &&
      typeof parsed.endMs === 'number' &&
      Number.isFinite(parsed.endMs)
    ) {
      return syncSosTimerState(
        {
          status: 'running',
          endMs: parsed.endMs,
          remainingSec: Math.max(0, Math.ceil((parsed.endMs - nowMs) / 1000)),
        },
        nowMs,
      );
    }
    return null;
  } catch {
    return null;
  }
}

let currentState: SosTimerState = createInitialSosTimerState();
let hydrated = false;
let intervalId: number | null = null;
let listenersAttached = false;
const listeners = new Set<() => void>();

function persistState(state: SosTimerState): boolean {
  try {
    if (typeof window === 'undefined') return true;
    if (state.status === 'idle') {
      window.sessionStorage.removeItem(SOS_TIMER_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(SOS_TIMER_STORAGE_KEY, serializeSosTimerState(state));
    }
    return state.status !== 'idle' || window.sessionStorage.getItem(SOS_TIMER_STORAGE_KEY) === null;
  } catch { return false; }
}

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

function stopTicker() {
  if (typeof window === 'undefined') return;
  if (intervalId !== null) {
    window.clearInterval(intervalId);
    intervalId = null;
  }
  if (listenersAttached) {
    document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    window.removeEventListener('focus', onVisibilityOrFocus);
    listenersAttached = false;
  }
}

function syncRuntimeFromClock() {
  const next = syncSosTimerState(currentState, Date.now());
  if (next !== currentState) {
    currentState = next;
    persistState(currentState);
    if (currentState.status !== 'running') {
      stopTicker();
    }
    notifyListeners();
  }
}

function onVisibilityOrFocus() {
  if (document.visibilityState === 'visible') {
    syncRuntimeFromClock();
  }
}

function ensureTicker() {
  if (typeof window === 'undefined') return;
  if (currentState.status !== 'running' || listeners.size === 0) {
    stopTicker();
    return;
  }
  if (intervalId === null) {
    intervalId = window.setInterval(syncRuntimeFromClock, 250);
  }
  if (!listenersAttached) {
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    window.addEventListener('focus', onVisibilityOrFocus);
    listenersAttached = true;
  }
}

export function hydrateSosTimer(): void {
  if (typeof window === 'undefined' || hydrated) return;
  hydrated = true;
  try {
    const raw = window.sessionStorage.getItem(SOS_TIMER_STORAGE_KEY);
    const restored = parseSosTimerState(raw, Date.now());
    if (restored) {
      currentState = restored;
      persistState(currentState);
      ensureTicker();
      notifyListeners();
    }
  } catch {
    // Ignore storage errors.
  }
}

function startSharedTimer() {
  currentState = startSosTimerState(currentState, Date.now());
  persistState(currentState);
  ensureTicker();
  notifyListeners();
}

function pauseSharedTimer() {
  currentState = pauseSosTimerState(currentState, Date.now());
  persistState(currentState);
  stopTicker();
  notifyListeners();
}

export function resetSharedTimer(): boolean {
  hydrated = true;
  currentState = resetSosTimerState();
  const cleared = persistState(currentState);
  stopTicker();
  notifyListeners();
  return cleared;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  ensureTicker();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      stopTicker();
    }
  };
}

function getSnapshot(): SosTimerState {
  return currentState;
}

function getServerSnapshot(): SosTimerState {
  return INITIAL_STATE;
}

export function useSharedSosTimer() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return {
    status: state.status,
    remainingSec: state.remainingSec,
    isRunning: state.status === 'running',
    isPaused: state.status === 'paused',
    isDone: state.status === 'done',
    start: startSharedTimer,
    pause: pauseSharedTimer,
    reset: resetSharedTimer,
  };
}
