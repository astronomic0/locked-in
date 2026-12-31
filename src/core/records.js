// Saved runs: what a record holds, comparisons, progress series, and the export file.
import { CONFIG } from './config.js';
import { MODES } from './modes.js';
import { DEVICES, readSettings } from './settings.js';
import { dayKey } from './streak.js';

export const FORMAT = 1;
export const DIMENSIONS = ['3d', '2d'];
export const lengthsFor = (mode) => (MODES[mode].byAttempts ? CONFIG.reaction.attempts : CONFIG.lengths);

/** Builds the stored form of a finished run from its results. */
export function makeRecord(result, id, date) {
  const { score, bestCombo, device, dimension, mode, length, sensitivity, fov, rawInput, configVersion, observation, ...measures } =
    result;
  const day = dayKey(new Date(date));
  return { id, date, day, device, dimension, mode, length, score, measures, bestCombo, sensitivity, fov, rawInput, configVersion };
}

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const atLeast = (value, min) => Number.isFinite(value) && value >= min;

/** A clean copy of a run, or null if anything about it is wrong. */
export function readRun(run) {
  if (!isObject(run) || !isObject(run.measures)) return null;
  const { id, date, day, device, dimension, mode, length, score, measures, bestCombo, sensitivity, fov, rawInput, configVersion } = run;
  const valid =
    typeof id === 'string' && id.length > 0 && id.length <= 64 &&
    typeof date === 'string' && !Number.isNaN(Date.parse(date)) &&
    DEVICES.includes(device) &&
    DIMENSIONS.includes(dimension) &&
    Object.hasOwn(MODES, mode) &&
    lengthsFor(mode).includes(length) &&
    atLeast(score, 0) && atLeast(bestCombo, 0) && atLeast(sensitivity, 0) && atLeast(fov, 1) &&
    typeof rawInput === 'boolean' &&
    Number.isInteger(configVersion) &&
    (day === undefined || /^\d{4}-\d{2}-\d{2}$/.test(day)) &&
    Object.values(measures).every((value) => value === null || Number.isFinite(value));
  if (!valid) return null;
  return { id, date, ...(day && { day }), device, dimension, mode, length, score, measures: { ...measures }, bestCombo, sensitivity, fov, rawInput, configVersion };
}

/** Only runs with the same device, 2D or 3D, mode and length, oldest first. */
export const filterRuns = (runs, { device, dimension, mode, length }) =>
  runs
    .filter((r) => r.device === device && r.dimension === dimension && r.mode === mode && r.length === length)
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));

const average = (values) => values.reduce((a, b) => a + b, 0) / values.length;

/** How a new run compares with earlier ones like it. null when there are none. */
export function compare(earlier, run) {
  const scores = filterRuns(earlier, run).map((r) => r.score);
  if (!scores.length) return null;
  const best = Math.max(...scores);
  const recent = scores.slice(-CONFIG.progress.recentRuns);
  return { best: run.score - best, recent: Math.round(run.score - average(recent)), count: recent.length };
}

/** Each point is the average of itself and up to window-1 points before it. */
export const movingAverage = (values, window = CONFIG.progress.averageWindow) =>
  values.map((_, i) => average(values.slice(Math.max(0, i - window + 1), i + 1)));

export const exportData = (runs, settings) => JSON.stringify({ app: 'locked-in', format: FORMAT, settings, runs }, null, 2);

/** Checks a whole export file. Throws with a readable reason and never returns partial data. */
export function parseImport(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  if (!isObject(data) || data.app !== 'locked-in') throw new Error('This is not a Locked In export.');
  if (data.format !== FORMAT) throw new Error('This export comes from a different version and cannot be read.');
  if (!isObject(data.settings) || !Array.isArray(data.runs)) throw new Error('The export is missing its settings or runs.');
  const ids = new Set();
  const runs = data.runs.map((entry, i) => {
    const run = readRun(entry);
    if (!run || ids.has(run.id)) throw new Error(`Run ${i + 1} in the file is damaged or repeated.`);
    ids.add(run.id);
    return run;
  });
  return { runs, settings: readSettings(data.settings) };
}
