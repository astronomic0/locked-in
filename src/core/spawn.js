import { CONFIG } from './config.js';
import { angleTo, onScreen } from './geometry.js';

/**
 * A new target position that overlaps no other, is fully on screen and is not under the crosshair.
 * If the player is looking away from the whole area, the on-screen rule is dropped.
 */
export function spawnTarget(rng, others, view, screen, spec = CONFIG.flick) {
  const { area, radius, gap, crosshairMargin, spawnTries } = spec;
  const { eye } = CONFIG;
  let offScreen = null;
  for (let i = 0; i < spawnTries; i++) {
    const point = {
      x: area.minX + rng() * (area.maxX - area.minX),
      y: area.minY + rng() * (area.maxY - area.minY),
      z: area.z,
    };
    if (others.some((o) => Math.hypot(o.x - point.x, o.y - point.y) < radius * 2 + gap)) continue;
    const distance = Math.hypot(point.x - eye.x, point.y - eye.y, point.z - eye.z);
    const size = (Math.asin(radius / distance) * 180) / Math.PI;
    if (angleTo(view, eye, point) < size + crosshairMargin) continue;
    if (onScreen(view, eye, point, radius, screen.fov, screen.aspect)) return point;
    offScreen ??= point;
  }
  if (offScreen) return offScreen;
  throw new Error('No room to spawn a target. Check the mode settings in config.js.');
}
