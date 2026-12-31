import { CONFIG } from './config.js';
import { createRng } from './rng.js';
import { spawnTarget } from './spawn.js';
import { aimError, aimsAt, angleTo } from './geometry.js';
import { accuracy, score } from './score.js';

export function createFlick(seed, view, screen) {
  const rng = createRng(seed);
  const targets = [];
  for (let i = 0; i < CONFIG.flick.targets; i++) targets.push(spawnTarget(rng, targets, view, screen));
  return { rng, targets, shots: 0, hits: 0, combo: 0, bestCombo: 0, misses: [] };
}

/** One shot at the current view. Returns true on a hit. */
export function shoot(game, view, screen) {
  const { eye } = CONFIG;
  const { radius } = CONFIG.flick;
  game.shots++;
  const index = game.targets.findIndex((target) => aimsAt(view, eye, target, radius));
  if (index < 0) {
    game.combo = 0;
    let nearest = game.targets[0];
    for (const target of game.targets) if (angleTo(view, eye, target) < angleTo(view, eye, nearest)) nearest = target;
    if (angleTo(view, eye, nearest) <= CONFIG.observation.nearDegrees) game.misses.push(aimError(view, eye, nearest));
    return false;
  }
  game.hits++;
  game.bestCombo = Math.max(game.bestCombo, ++game.combo);
  // The old position stays in the list while choosing, so the new one appears elsewhere.
  game.targets[index] = spawnTarget(game.rng, game.targets, view, screen);
  return true;
}

/** One sentence based on where the misses actually landed. */
export function observe(game) {
  const { minMisses, majority } = CONFIG.observation;
  const total = game.misses.length;
  if (game.shots === 0) return 'No shots fired.';
  if (game.hits === game.shots) return 'No misses.';
  if (total < minMisses) return 'Too few misses to show a pattern.';
  const sides = [
    ['left of', game.misses.filter((m) => m.x < 0).length],
    ['right of', game.misses.filter((m) => m.x > 0).length],
    ['below', game.misses.filter((m) => m.y < 0).length],
    ['above', game.misses.filter((m) => m.y > 0).length],
  ];
  const [side, count] = sides.reduce((a, b) => (b[1] > a[1] ? b : a));
  if (count / total < majority) return 'Your misses are spread evenly around the targets.';
  return `${count} of ${total} misses landed ${side} the target.`;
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
