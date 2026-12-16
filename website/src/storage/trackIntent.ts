import type { TrackId } from '../content/siteContent.ts';

const PENDING_TRACK_KEY = 'nebudu.workspace-track-intent.v1';
const CONTEXT_TRACK_KEY = 'nebudu.context-track.v1';
const DEMO_TRACK_KEY = 'nebudu.demo-track.v1';

function parseTrack(value: string | null): TrackId | null {
  return value === 'smoke' || value === 'drink' ? value : null;
}

function safeRead(key: string): TrackId | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    return parseTrack(window.sessionStorage.getItem(key));
  } catch {
    return null;
  }
}

function safeWrite(key: string, track: TrackId): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(key, track);
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

function safeRemove(key: string): boolean {
  try {
    if (typeof window === 'undefined') return true;
    window.sessionStorage.removeItem(key);
    return window.sessionStorage.getItem(key) === null;
  } catch { return false; }
}

export function clearTrackIntents(): boolean {
  return [PENDING_TRACK_KEY, CONTEXT_TRACK_KEY, DEMO_TRACK_KEY].map(safeRemove).every(Boolean);
}

export function setPendingWorkspaceTrack(track: TrackId): void {
  safeWrite(PENDING_TRACK_KEY, track);
}

export function peekPendingWorkspaceTrack(): TrackId | null {
  return safeRead(PENDING_TRACK_KEY);
}

export function consumePendingWorkspaceTrack(): TrackId | null {
  const value = safeRead(PENDING_TRACK_KEY);
  if (value) safeRemove(PENDING_TRACK_KEY);
  return value;
}

export function setContextTrack(track: TrackId): void {
  safeWrite(CONTEXT_TRACK_KEY, track);
}

export function getContextTrack(): TrackId | null {
  return safeRead(CONTEXT_TRACK_KEY);
}

export function setDemoTrackIntent(track: TrackId): void {
  safeWrite(DEMO_TRACK_KEY, track);
}

export function consumeDemoTrackIntent(): TrackId | null {
  const value = safeRead(DEMO_TRACK_KEY);
  if (value) safeRemove(DEMO_TRACK_KEY);
  return value;
}
