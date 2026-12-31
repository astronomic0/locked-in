import { CONFIG } from './config.js';
import { MODES } from './modes.js';

const TIERS = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Master'];
const DIVISIONS = ['III', 'II', 'I'];
const TOP = TIERS.length * DIVISIONS.length;
const DAY = 24 * 60 * 60 * 1000;

export const rankedLength = (mode) => (MODES[mode].byAttempts ? CONFIG.ranks.attempts : CONFIG.ranks.length);

/** A score's place on the ladder, from 0 (bottom of Bronze III) to 18 (Locked In). */
export function position(mode, score) {
  const floors = CONFIG.ranks.thresholds[mode];
  if (score >= floors[TIERS.length]) return TOP;
  if (score < floors[0]) return 0;
  let tier = 0;
  while (score >= floors[tier + 1]) tier++;
  return (tier + (score - floors[tier]) / (floors[tier + 1] - floors[tier])) * DIVISIONS.length;
}

export function rankName(place) {
  // The small allowance keeps a score exactly on a boundary from rounding down.
  const step = Math.min(TOP, Math.floor(place + 1e-9));
  if (step === TOP) return 'Locked In';
  return `${TIERS[Math.floor(step / DIVISIONS.length)]} ${DIVISIONS[step % DIVISIONS.length]}`;
}

/** Whether a run can count for ranks. Mouse runs need raw input. */
export const isRankable = (run) => run.length === rankedLength(run.mode) && (run.device !== 'mouse' || run.rawInput);

/** `needed` is how many more counting runs it takes; `place` is null until it reaches 0. */
export function modeRank(runs, { device, dimension, mode }, now) {
  const { days, best } = CONFIG.ranks;
  const scores = runs
    .filter((r) => r.device === device && r.dimension === dimension && r.mode === mode && isRankable(r))
    .filter((r) => now - Date.parse(r.date) <= days * DAY)
    .map((r) => r.score)
    .sort((a, b) => b - a)
    .slice(0, best);
  if (scores.length < best) return { place: null, needed: best - scores.length };
  const score = scores.reduce((a, b) => a + b, 0) / best;
  return { place: position(mode, score), needed: 0, score };
}

/** The average place over all five modes, once every one is ranked. */
export function overallRank(runs, { device, dimension }, now) {
  const places = Object.keys(MODES).map((mode) => modeRank(runs, { device, dimension, mode }, now).place);
  const ranked = places.filter((place) => place !== null);
  if (ranked.length < places.length) return { place: null, ranked: ranked.length, total: places.length };
  return { place: ranked.reduce((a, b) => a + b, 0) / ranked.length, ranked: ranked.length, total: places.length };
}
