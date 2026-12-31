export const CONFIG = {
  version: 1,
  pitchLimit: 89.9,
  fov: { default: 70, min: 40, max: 120 },
  // Degrees per count. The slider is logarithmic between these.
  sensitivity: { min: 0.005, max: 0.6, mouse: 0.05, trackpad: 0.12 },
  countdownSeconds: 3,
  progress: { averageWindow: 5, recentRuns: 10 },
  // Ranks are beta: these thresholds are guesses, to be tuned from real runs.
  ranks: {
    length: 60,
    attempts: 10,
    days: 30,
    best: 3,
    // Score where each of Bronze, Silver, Gold, Platinum, Diamond, Master and Locked In starts.
    // Lower scores than the first are still Bronze III.
    thresholds: {
      flick: [2000, 3500, 5000, 6500, 8000, 9500, 11500],
      tracking: [1000, 2000, 2800, 3500, 4200, 4800, 5400],
      switching: [3000, 5000, 7000, 9000, 11000, 13000, 16000],
      precision: [1000, 2000, 3000, 4000, 5200, 6500, 8000],
      reaction: [600, 680, 720, 750, 775, 800, 830],
    },
  },
  // The 2D play area, on a flat plane in the same units as the room. It is always 16:10.
  flat: { width: 14, height: 8.75, centerX: 0, centerY: 2.65, depth: 10 },
  // Camera position in the room.
  eye: { x: 0, y: 2, z: 0 },
  lengths: [30, 60, 120],
  defaultLength: 60,
  flick: {
    targets: 3,
    radius: 0.35,
    // Targets appear inside this rectangle on a plane in front of the player.
    area: { minX: -5, maxX: 5, minY: 0.8, maxY: 4.5, z: -10 },
    gap: 0.6, // smallest space between two targets
    crosshairMargin: 3, // degrees between a new target's edge and the crosshair
    spawnTries: 200,
  },
  scoring: { pointsPerHit: 100, pointsPerSecondOnTarget: 100, pointsPerKill: 300 },
  // Moving targets are simulated in fixed steps, so the frame rate cannot change them.
  stepMs: 2,
  // Moving targets change direction every turnMin to turnMax seconds and turn at turnRate radians per second.
  movement: { turnMin: 0.4, turnMax: 1.2, turnRate: 5 },
  tracking: {
    radius: 0.45,
    speed: 3.2,
    area: { minX: -5, maxX: 5, minY: 0.8, maxY: 4.5, z: -10 },
    gap: 0.6,
    crosshairMargin: 3,
    spawnTries: 200,
  },
  switching: {
    targets: 4,
    hitsToKill: 3,
    radius: 0.4,
    speed: 1.6,
    area: { minX: -6, maxX: 6, minY: 0.8, maxY: 4.5, z: -10 },
    gap: 0.6,
    crosshairMargin: 3,
    spawnTries: 200,
  },
  precision: {
    radius: 0.13,
    area: { minX: -4, maxX: 4, minY: 0.8, maxY: 4, z: -10 },
    gap: 0,
    crosshairMargin: 6,
    spawnTries: 200,
  },
  reaction: {
    attempts: [5, 10, 20],
    defaultAttempts: 10,
    radius: 0.8,
    position: { x: 0, y: 2, z: -10 },
    minDelayMs: 1500,
    maxDelayMs: 4000,
    minHumanMs: 100, // faster than this is a guess, so it counts as a foul
    settleMs: 250, // clicks right after an attempt are ignored
    scoreCeilingMs: 1000,
  },
  observation: { minMisses: 6, majority: 0.65, nearDegrees: 20 },
  calibration: { attempts: 3, maxSpread: 0.05, minCounts: 200, fineStep: 0.01, finestStep: 0.001 },
};
