import { CONFIG } from './config.js';

/** Pause and resume state. Times are high-resolution milliseconds. */
export const createRun = () => ({ state: 'idle', endsAt: 0 });

export function startCountdown(run, now) {
  run.state = 'countdown';
  run.endsAt = now + CONFIG.countdownSeconds * 1000;
}

export function tick(run, now) {
  if (run.state === 'countdown' && now >= run.endsAt) run.state = 'running';
}

export function pause(run) {
  if (run.state !== 'idle') run.state = 'paused';
}

export const stop = (run) => void (run.state = 'idle');

export const secondsLeft = (run, now) => Math.max(0, Math.ceil((run.endsAt - now) / 1000));
