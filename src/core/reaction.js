import { CONFIG } from './config.js';
import { createRng } from './rng.js';

const { reaction } = CONFIG;

const delay = (rng) => reaction.minDelayMs + rng() * (reaction.maxDelayMs - reaction.minDelayMs);

/** `results` holds one entry per attempt: milliseconds, or null for a foul. */
export function createReaction(seed, attempts) {
  const rng = createRng(seed);
  return {
    rng, attempts, targets: [reaction.position], results: [],
    go: false, goAt: delay(rng), ignoreUntil: 0, combo: 0, bestCombo: 0,
  };
}

/** Call once per drawn frame: the time is taken from the frame that shows the change. */
export function advanceReaction(game, playMs) {
  if (game.go || playMs < game.goAt) return;
  game.go = true;
  game.goAt = playMs;
}

/** A pause restarts the current attempt, so it cannot be used to prepare a click. */
export function interruptReaction(game, playMs) {
  game.go = false;
  game.goAt = playMs + delay(game.rng);
}

export function clickReaction(game, playMs) {
  if (reactionDone(game) || playMs < game.ignoreUntil) return;
  const ms = game.go ? playMs - game.goAt : null;
  const valid = ms !== null && ms >= reaction.minHumanMs;
  game.results.push(valid ? ms : null);
  game.combo = valid ? game.combo + 1 : 0;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  game.ignoreUntil = playMs + reaction.settleMs;
  interruptReaction(game, playMs);
}

export const reactionDone = (game) => game.results.length >= game.attempts;

export function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Faster is higher. Fouls shrink the score, so clicking early cannot pay. */
export function reactionScore(game) {
  const times = game.results.filter((ms) => ms !== null);
  if (!times.length) return 0;
  return Math.round(Math.max(0, reaction.scoreCeilingMs - median(times)) * (times.length / game.results.length));
}

export function observeReaction(game) {
  const times = game.results.filter((ms) => ms !== null);
  if (times.length < 6) return 'Too few clean attempts to show a pattern.';
  const half = Math.floor(times.length / 2);
  const change = Math.round(median(times.slice(-half)) - median(times.slice(0, half)));
  if (Math.abs(change) < 10) return 'Your times held steady from start to finish.';
  return `Your second half was ${Math.abs(change)} ms ${change > 0 ? 'slower' : 'faster'} than your first.`;
}

export function summarizeReaction(game) {
  const times = game.results.filter((ms) => ms !== null);
  return {
    score: reactionScore(game),
    median: median(times),
    best: times.length ? Math.min(...times) : null,
    fouls: game.results.length - times.length,
    bestCombo: game.bestCombo,
    observation: observeReaction(game),
  };
}
