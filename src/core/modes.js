// The five modes behind one shape, so the app can run any of them.
import { CONFIG } from './config.js';
import { FLAT_DEGREES } from './geometry.js';
import { score } from './score.js';
import { createFlick, shoot, summarize } from './flick.js';
import { advanceTracking, createTracking, summarizeTracking, trackingScore } from './tracking.js';
import { advanceSwitching, createSwitching, shootSwitching, summarizeSwitching, switchingScore } from './switching.js';
import { createPrecision, precisionScore, shootPrecision, summarizePrecision } from './precision.js';
import {
  advanceReaction, clickReaction, createReaction, interruptReaction, reactionDone, reactionScore, summarizeReaction,
} from './reaction.js';

const percent = (share) => `${(share * 100).toFixed(1)}%`;
const seconds = (value) => (value === null ? '-' : `${value.toFixed(2)} s`);
/** 3D errors are angles. 2D errors are shown as a share of the play area's height. */
function error(r) {
  if (r.averageError === null) return '-';
  if (r.dimension !== '2d') return `${r.averageError.toFixed(2)}°`;
  return `${((r.averageError / FLAT_DEGREES / CONFIG.flat.height) * 100).toFixed(1)}% of play height`;
}
const millis = (value) => (value === null ? '-' : `${Math.round(value)} ms`);

export const MODES = {
  flick: {
    name: 'Flicking',
    help: 'Click or press F to shoot.',
    radius: CONFIG.flick.radius,
    create: createFlick,
    shoot,
    score: (game) => score(game.hits, game.shots),
    combo: (game) => game.combo,
    summarize,
    lines: (r) => [`Hits ${r.hits} of ${r.shots}`, `Accuracy ${percent(r.accuracy)}`, `Time per hit ${seconds(r.timePerHit)}`, `Best combo ${r.bestCombo}`],
  },
  tracking: {
    name: 'Tracking',
    help: 'Keep the crosshair on the target. No clicking.',
    radius: CONFIG.tracking.radius,
    create: createTracking,
    advance: advanceTracking,
    score: trackingScore,
    combo: (game) => (game.streakMs / 1000).toFixed(1),
    summarize: summarizeTracking,
    lines: (r) => [`On target ${percent(r.onTarget)}`, `Average error ${error(r)}`, `Longest streak ${seconds(r.bestCombo)}`],
  },
  switching: {
    name: 'Target switching',
    help: `Each target takes ${CONFIG.switching.hitsToKill} hits. Click or press F.`,
    radius: CONFIG.switching.radius,
    create: createSwitching,
    advance: advanceSwitching,
    shoot: shootSwitching,
    score: switchingScore,
    combo: (game) => game.combo,
    summarize: summarizeSwitching,
    lines: (r) => [`Kills ${r.kills}`, `Accuracy ${percent(r.accuracy)} (${r.hits} of ${r.shots})`, `Switch time ${seconds(r.switchTime)}`, `Best combo ${r.bestCombo}`],
  },
  precision: {
    name: 'Precision',
    help: 'Tiny targets. Misses cost more. Click or press F.',
    radius: CONFIG.precision.radius,
    create: createPrecision,
    shoot: shootPrecision,
    score: precisionScore,
    combo: (game) => game.combo,
    summarize: summarizePrecision,
    lines: (r) => [`Hits ${r.hits} of ${r.shots}`, `Accuracy ${percent(r.accuracy)}`, `Time per hit ${seconds(r.timePerHit)}`, `Average error ${error(r)}`, `Best combo ${r.bestCombo}`],
  },
  reaction: {
    name: 'Reaction',
    help: 'Click when the target changes color. Times include screen and mouse delay.',
    radius: CONFIG.reaction.radius,
    byAttempts: true,
    create: (seed, view, screen, attempts) => createReaction(seed, attempts),
    advanceOnFrame: advanceReaction,
    shoot: (game, view, screen, playMs) => clickReaction(game, playMs),
    interrupt: interruptReaction,
    done: reactionDone,
    score: reactionScore,
    combo: (game) => game.combo,
    summarize: summarizeReaction,
    lines: (r) => [`Median ${millis(r.median)}`, `Best ${millis(r.best)}`, `Fouls ${r.fouls}`, `Best combo ${r.bestCombo}`, 'Times include screen and mouse delay.'],
  },
};
