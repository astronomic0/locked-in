import { CONFIG } from './config.js';

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const clampSensitivity = (dpc) => clamp(dpc, CONFIG.sensitivity.min, CONFIG.sensitivity.max);

/** Mutates the view so the input path allocates nothing. Yaw grows turning right, pitch looking up. */
export function applyMove(view, dx, dy, degPerCount) {
  view.yaw += dx * degPerCount;
  view.pitch = clamp(view.pitch - dy * degPerCount, -CONFIG.pitchLimit, CONFIG.pitchLimit);
}

export const degPerCountFromCounts = (countsPer360) => 360 / countsPer360;
export const degPerCountFromCm360 = (cm, dpi) => 360 / ((cm / 2.54) * dpi);
export const cm360 = (degPerCount, dpi) => (360 / degPerCount / dpi) * 2.54;

export function sliderToSensitivity(t) {
  const { min, max } = CONFIG.sensitivity;
  return min * (max / min) ** t;
}

export function sensitivityToSlider(dpc) {
  const { min, max } = CONFIG.sensitivity;
  return Math.log(dpc / min) / Math.log(max / min);
}

/**
 * Rescales a measured 360 match to new Rivals values. Assumes turn speed is proportional
 * to both the Roblox sensitivity and the Rivals percentage. No game formula is used.
 */
export function scaleFromMatch(match, roblox, percent) {
  return clampSensitivity(match.degPerCount * (roblox / match.roblox) * (percent / match.percent));
}

/** Each attempt is the net horizontal counts of one marked 360. Direction does not matter. */
export function evaluateCalibration(attempts) {
  const counts = attempts.map(Math.abs);
  const average = counts.reduce((a, b) => a + b, 0) / counts.length;
  const spread = (Math.max(...counts) - Math.min(...counts)) / average;
  return {
    counts,
    average,
    spread,
    consistent: spread <= CONFIG.calibration.maxSpread,
    degPerCount: degPerCountFromCounts(average),
  };
}
