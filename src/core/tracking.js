import { CONFIG } from './config.js';
import { createRng } from './rng.js';
import { spawnTarget } from './spawn.js';
import { makeMover, moveTarget } from './movement.js';
import { aimError, aimsAt, angleTo } from './geometry.js';

const scratch = {};

export function createTracking(seed, view, screen) {
  const rng = createRng(seed);
  const targets = [makeMover(rng, spawnTarget(rng, [], view, screen, CONFIG.tracking))];
  return { rng, targets, time: 0, onMs: 0, errorSum: 0, streakMs: 0, bestStreakMs: 0, behindMs: 0, aheadMs: 0 };
}

/** Plays up to `playMs` with the view as it has been since the last call. */
export function advanceTracking(game, playMs, view) {
  const { eye, stepMs, tracking } = CONFIG;
  const target = game.targets[0];
  while (game.time + stepMs <= playMs) {
    game.time += stepMs;
    moveTarget(game.rng, target, tracking, stepMs / 1000);
    game.errorSum += angleTo(view, eye, target) * stepMs;
    if (aimsAt(view, eye, target, tracking.radius)) {
      game.onMs += stepMs;
      game.streakMs += stepMs;
      game.bestStreakMs = Math.max(game.bestStreakMs, game.streakMs);
    } else {
      game.streakMs = 0;
      aimError(view, eye, target, scratch);
      if (scratch.x * target.vx + scratch.y * target.vy < 0) game.behindMs += stepMs;
      else game.aheadMs += stepMs;
    }
  }
}

export const trackingScore = (game) => Math.round((game.onMs / 1000) * CONFIG.scoring.pointsPerSecondOnTarget);

export function observeTracking(game) {
  const off = game.behindMs + game.aheadMs;
  if (off < 1000) return 'You were off the target too briefly to show a pattern.';
  const behind = game.behindMs / off;
  const percent = (share) => Math.round(share * 100);
  if (behind >= CONFIG.observation.majority) return `When off the target you were behind it ${percent(behind)}% of the time.`;
  if (1 - behind >= CONFIG.observation.majority) return `When off the target you were ahead of it ${percent(1 - behind)}% of the time.`;
  return 'When off the target you were ahead and behind about equally.';
}

export function summarizeTracking(game) {
  return {
    score: trackingScore(game),
    onTarget: game.time ? game.onMs / game.time : 0,
    averageError: game.time ? game.errorSum / game.time : 0,
    bestCombo: game.bestStreakMs / 1000,
    observation: observeTracking(game),
  };
}
