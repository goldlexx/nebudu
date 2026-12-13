import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INITIAL_SOS_TIMER_SECONDS,
  createInitialSosTimerState,
  parseSosTimerState,
  pauseSosTimerState,
  resetSosTimerState,
  serializeSosTimerState,
  startSosTimerState,
  syncSosTimerState,
} from './sosTimer.ts';

test('shared SOS timer starts, counts down, pauses, resumes, finishes, and resets cleanly', () => {
  const t0 = 1_700_000_000_000;
  const idle = createInitialSosTimerState();
  assert.equal(idle.status, 'idle');
  assert.equal(idle.remainingSec, INITIAL_SOS_TIMER_SECONDS);

  const running = startSosTimerState(idle, t0);
  assert.equal(running.status, 'running');
  assert.equal(running.remainingSec, 300);
  assert.equal(running.endMs, t0 + 300_000);

  const after12s = syncSosTimerState(running, t0 + 12_200);
  assert.equal(after12s.status, 'running');
  assert.equal(after12s.remainingSec, 288);

  const paused = pauseSosTimerState(after12s, t0 + 12_200);
  assert.equal(paused.status, 'paused');
  assert.equal(paused.endMs, null);
  assert.equal(paused.remainingSec, 288);

  const resumed = startSosTimerState(paused, t0 + 20_000);
  assert.equal(resumed.status, 'running');
  assert.equal(resumed.remainingSec, 288);
  assert.equal(resumed.endMs, t0 + 20_000 + 288_000);

  const done = syncSosTimerState(resumed, t0 + 20_000 + 288_000);
  assert.equal(done.status, 'done');
  assert.equal(done.remainingSec, 0);
  assert.equal(done.endMs, null);

  const restartedFromDone = startSosTimerState(done, t0 + 400_000);
  assert.equal(restartedFromDone.status, 'running');
  assert.equal(restartedFromDone.remainingSec, 300);

  const reset = resetSosTimerState();
  assert.deepEqual(reset, idle);
});

test('shared SOS timer serializes and restores across language navigation', () => {
  const t0 = 1_700_000_000_000;
  const running = startSosTimerState(createInitialSosTimerState(), t0);
  const rawRunning = serializeSosTimerState(running);
  const restoredRunning = parseSosTimerState(rawRunning, t0 + 5_000);
  assert.equal(restoredRunning?.status, 'running');
  assert.equal(restoredRunning?.remainingSec, 295);

  const paused = pauseSosTimerState(restoredRunning!, t0 + 5_000);
  const rawPaused = serializeSosTimerState(paused);
  const restoredPaused = parseSosTimerState(rawPaused, t0 + 50_000);
  assert.equal(restoredPaused?.status, 'paused');
  assert.equal(restoredPaused?.remainingSec, 295);

  const expired = parseSosTimerState(rawRunning, t0 + 305_000);
  assert.equal(expired?.status, 'done');
  assert.equal(expired?.remainingSec, 0);
});
