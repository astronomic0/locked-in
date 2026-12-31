import { CONFIG } from './config.js';
import { createRng } from './rng.js';
import { spawnTarget } from './spawn.js';
import { angleTo } from './geometry.js';
import { accuracy } from './score.js';
import { createShots, observe, takeShot } from './shots.js';

export function createPrecision(seed, view, screen) {
  const rng = createRng(seed);
  return { rng, targets: [spawnTarget(rng, [], view, screen, CONFIG.precision)], errorSum: 0, errors: 0, ...createShots() };
}

export function shootPrecision(game, view, screen) {
  const error = angleTo(view, CONFIG.eye, game.targets[0]);
  // Shots aimed nowhere near the target would swamp the average.
  if (error <= CONFIG.observation.nearDegrees) {
    game.errorSum += error;
    game.errors++;
  }
  if (takeShot(game, view, CONFIG.precision.radius) < 0) return;
  game.targets[0] = spawnTarget(game.rng, game.targets, view, screen, CONFIG.precision);
}

/** Accuracy counts twice, so a miss costs more here. */
export const precisionScore = (game) =>
  Math.round(game.hits * CONFIG.scoring.pointsPerHit * accuracy(game.hits, game.shots) ** 2);

export function summarizePrecision(game, seconds) {
  return {
    score: precisionScore(game),
    hits: game.hits,
    shots: game.shots,
    accuracy: accuracy(game.hits, game.shots),
    timePerHit: game.hits ? seconds / game.hits : null,
    averageError: game.errors ? game.errorSum / game.errors : null,
    bestCombo: game.bestCombo,
    observation: observe(game),
  };
}
