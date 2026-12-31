import { CONFIG } from './config.js';
import { clamp, clampSensitivity } from './aim.js';

export const DEVICES = ['mouse', 'trackpad'];

/** Turns anything (old, missing or damaged data) into valid settings. */
export function readSettings(data) {
  const number = (value, fallback) => (Number.isFinite(value) && value > 0 ? value : fallback);
  const profile = (device) => {
    const saved = data?.profiles?.[device];
    return {
      degPerCount: clampSensitivity(number(saved?.degPerCount, CONFIG.sensitivity[device])),
      dpi: number(saved?.dpi, null),
    };
  };
  return {
    device: DEVICES.includes(data?.device) ? data.device : 'mouse',
    fov: clamp(number(data?.fov, CONFIG.fov.default), CONFIG.fov.min, CONFIG.fov.max),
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
