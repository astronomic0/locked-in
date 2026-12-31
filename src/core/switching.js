import { CONFIG } from './config.js';
import { createRng } from './rng.js';
import { spawnTarget } from './spawn.js';
import { makeMover, moveTarget } from './movement.js';
import { accuracy } from './score.js';
import { createShots, observe, takeShot } from './shots.js';

const spawn = (rng, others, view, screen) => ({
  ...makeMover(rng, spawnTarget(rng, others, view, screen, CONFIG.switching)),
  health: CONFIG.switching.hitsToKill,
});

export function createSwitching(seed, view, screen) {
  const rng = createRng(seed);
  const targets = [];
  for (let i = 0; i < CONFIG.switching.targets; i++) targets.push(spawn(rng, targets, view, screen));
  return { rng, targets, time: 0, kills: 0, killedAt: null, switchSum: 0, switches: 0, ...createShots() };
}

export function advanceSwitching(game, playMs) {
  const { stepMs, switching } = CONFIG;
  while (game.time + stepMs <= playMs) {
    game.time += stepMs;
    for (const target of game.targets) moveTarget(game.rng, target, switching, stepMs / 1000);
  }
}

export function shootSwitching(game, view, screen, playMs) {
  advanceSwitching(game, playMs);
  const index = takeShot(game, view, CONFIG.switching.radius);
  if (index < 0) return;
  // Switch time: from finishing one target to the first hit after it.
  if (game.killedAt !== null) {
    game.switchSum += playMs - game.killedAt;
    game.switches++;
    game.killedAt = null;
  }
  if (--game.targets[index].health > 0) return;
  game.kills++;
  game.killedAt = playMs;
  game.targets[index] = spawn(game.rng, game.targets, view, screen);
}

export const switchingScore = (game) =>
  Math.round(game.kills * CONFIG.scoring.pointsPerKill * accuracy(game.hits, game.shots));

export function summarizeSwitching(game) {
  return {
    score: switchingScore(game),
    kills: game.kills,
    hits: game.hits,
    shots: game.shots,
    accuracy: accuracy(game.hits, game.shots),
    switchTime: game.switches ? game.switchSum / game.switches / 1000 : null,
    bestCombo: game.bestCombo,
    observation: observe(game),
  };
}
