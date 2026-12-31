export const CONFIG = {
  version: 1,
  pitchLimit: 89.9,
  fov: { default: 70, min: 40, max: 120 },
  // Degrees per count. The slider is logarithmic between these.
  sensitivity: { min: 0.005, max: 0.6, mouse: 0.05, trackpad: 0.12 },
  countdownSeconds: 3,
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
  scoring: { pointsPerHit: 100 },
  observation: { minMisses: 6, majority: 0.65, nearDegrees: 20 },
  calibration: { attempts: 3, maxSpread: 0.05, minCounts: 200, fineStep: 0.01, finestStep: 0.001 },
};
