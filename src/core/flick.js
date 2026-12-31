import { CONFIG } from './config.js';
import { createRng } from './rng.js';
import { spawnTarget } from './spawn.js';
import { accuracy, score } from './score.js';
import { createShots, observe, takeShot } from './shots.js';

export { observe };

export function createFlick(seed, view, screen) {
  const rng = createRng(seed);
  const targets = [];
  for (let i = 0; i < CONFIG.flick.targets; i++) targets.push(spawnTarget(rng, targets, view, screen));
  return { rng, targets, ...createShots() };
}

/** One shot at the current view. Returns true on a hit. */
export function shoot(game, view, screen) {
  const index = takeShot(game, view, CONFIG.flick.radius);
  if (index < 0) return false;
  // The old position stays in the list while choosing, so the new one appears elsewhere.
  game.targets[index] = spawnTarget(game.rng, game.targets, view, screen);
  return true;
}

export function summarize(game, seconds) {
  return {
    score: score(game.hits, game.shots),
    hits: game.hits,
    shots: game.shots,
    accuracy: accuracy(game.hits, game.shots),
    timePerHit: game.hits ? seconds / game.hits : null,
    bestCombo: game.bestCombo,
    observation: observe(game),
  };
}
