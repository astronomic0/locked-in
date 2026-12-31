import { CONFIG } from './config.js';
import { aimError, aimsAt, angleTo } from './geometry.js';

export const createShots = () => ({ shots: 0, hits: 0, combo: 0, bestCombo: 0, misses: [] });

/** Counts one shot and returns the index of the target hit, or -1. */
export function takeShot(game, view, radius) {
  const { eye } = CONFIG;
  game.shots++;
  let hit = -1;
  let nearest = 0;
  for (let i = 0; i < game.targets.length; i++) {
    const angle = angleTo(view, eye, game.targets[i]);
    if (angle < angleTo(view, eye, game.targets[nearest])) nearest = i;
    if (aimsAt(view, eye, game.targets[i], radius) && (hit < 0 || angle < angleTo(view, eye, game.targets[hit]))) hit = i;
  }
  if (hit >= 0) {
    game.hits++;
    game.bestCombo = Math.max(game.bestCombo, ++game.combo);
    return hit;
  }
  game.combo = 0;
  const target = game.targets[nearest];
  if (angleTo(view, eye, target) <= CONFIG.observation.nearDegrees) game.misses.push(aimError(view, eye, target));
  return -1;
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
