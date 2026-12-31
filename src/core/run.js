import { CONFIG } from './config.js';

/**
 * Countdown, timer and pause state. Times are high-resolution milliseconds from one clock.
 * A duration of 0 means no time limit (free practice).
 */
export const createRun = () => ({ state: 'idle', endsAt: 0, duration: 0, startedAt: 0, banked: 0 });

/** Starts a fresh run from zero. */
export function begin(run, now, duration = 0) {
  run.duration = duration;
  run.banked = 0;
  startCountdown(run, now);
}

/** Also used to resume: time already played is kept. */
export function startCountdown(run, now) {
  run.state = 'countdown';
  run.endsAt = now + CONFIG.countdownSeconds * 1000;
}

/** Milliseconds of play so far. */
export const elapsed = (run, now) => (run.state === 'running' ? run.banked + now - run.startedAt : run.banked);

export function tick(run, now) {
  if (run.state === 'countdown' && now >= run.endsAt) {
    run.state = 'running';
    run.startedAt = run.endsAt; // not `now`, so the frame rate cannot change the length
  }
  if (run.state === 'running' && run.duration && elapsed(run, now) >= run.duration) {
    run.state = 'done';
    run.banked = run.duration;
  }
}

export function pause(run, now) {
  tick(run, now);
  if (run.state !== 'countdown' && run.state !== 'running') return;
  run.banked = elapsed(run, now);
  run.state = 'paused';
}

export const stop = (run) => void (run.state = 'idle');

export const secondsLeft = (run, now) => Math.max(0, Math.ceil((run.endsAt - now) / 1000));
