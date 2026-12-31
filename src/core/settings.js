import { CONFIG } from './config.js';
import { MODES } from './modes.js';
import { readLook } from './look.js';
import { clamp, clampSensitivity } from './aim.js';

export const DEVICES = ['mouse', 'trackpad'];

/** Turns anything (old, missing or damaged data) into valid settings. */
export function readSettings(data) {
  const number = (value, fallback) => (Number.isFinite(value) && value > 0 ? value : fallback);
  const profile = (device) => {
    const saved = data?.profiles?.[device];
    const match = saved?.match;
    const whole = ['degPerCount', 'roblox', 'percent'].every((key) => number(match?.[key], null));
    return {
      roblox: number(saved?.roblox, null),
      percent: number(saved?.percent, null),
      match: whole ? { degPerCount: match.degPerCount, roblox: match.roblox, percent: match.percent } : null,
      degPerCount: clampSensitivity(number(saved?.degPerCount, CONFIG.sensitivity[device])),
      dpi: number(saved?.dpi, null),
    };
  };
  return {
    device: DEVICES.includes(data?.device) ? data.device : 'mouse',
    length: CONFIG.lengths.includes(data?.length) ? data.length : CONFIG.defaultLength,
    mode: Object.hasOwn(MODES, data?.mode) ? data.mode : 'flick',
    dimension: data?.dimension === '2d' ? '2d' : '3d',
    attempts: CONFIG.reaction.attempts.includes(data?.attempts) ? data.attempts : CONFIG.reaction.defaultAttempts,
    fov: clamp(number(data?.fov, CONFIG.fov.default), CONFIG.fov.min, CONFIG.fov.max),
    look: readLook(data?.look),
    profiles: { mouse: profile('mouse'), trackpad: profile('trackpad') },
  };
}

const KEY = 'locked-in.settings';

export function loadSettings(storage) {
  try {
    return readSettings(JSON.parse(storage.getItem(KEY)));
  } catch {
    return readSettings(null);
  }
}

export function saveSettings(storage, settings) {
  try {
    storage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage full or blocked: the settings still apply for this visit.
  }
}
