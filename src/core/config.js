export const CONFIG = {
  version: 1,
  pitchLimit: 89.9,
  fov: { default: 70, min: 40, max: 120 },
  // Degrees per count. The slider is logarithmic between these.
  sensitivity: { min: 0.005, max: 0.6, mouse: 0.05, trackpad: 0.12 },
  countdownSeconds: 3,
  calibration: { attempts: 3, maxSpread: 0.05, minCounts: 200, fineStep: 0.01, finestStep: 0.001 },
};
