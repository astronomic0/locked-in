// Yaw grows turning right, pitch looking up, both in degrees. Yaw 0 looks down -z.
// A flat (2D) view is a cursor { flat: true, x, y } on the target plane. Its distances are
// given in degrees as seen from `depth` away, so every mode's thresholds work in both.
import { CONFIG } from './config.js';

const DEG = Math.PI / 180;
/** Degrees per unit of 2D distance. */
export const FLAT_DEGREES = 1 / (CONFIG.flat.depth * DEG);

/** Ray-sphere test along the exact view angle. */
export function aimsAt(view, eye, target, radius) {
  if (view.flat) return (view.x - target.x) ** 2 + (view.y - target.y) ** 2 <= radius * radius;
  const cosPitch = Math.cos(view.pitch * DEG);
  const dx = Math.sin(view.yaw * DEG) * cosPitch;
  const dy = Math.sin(view.pitch * DEG);
  const dz = -Math.cos(view.yaw * DEG) * cosPitch;
  const x = target.x - eye.x;
  const y = target.y - eye.y;
  const z = target.z - eye.z;
  const along = x * dx + y * dy + z * dz;
  return along > 0 && x * x + y * y + z * z - along * along <= radius * radius;
}

/** Angle between the crosshair and a point, in degrees. */
export function angleTo(view, eye, point) {
  if (view.flat) return Math.hypot(view.x - point.x, view.y - point.y) * FLAT_DEGREES;
  const cosPitch = Math.cos(view.pitch * DEG);
  const x = point.x - eye.x;
  const y = point.y - eye.y;
  const z = point.z - eye.z;
  const dot =
    x * Math.sin(view.yaw * DEG) * cosPitch + y * Math.sin(view.pitch * DEG) - z * Math.cos(view.yaw * DEG) * cosPitch;
  return Math.acos(Math.min(1, Math.max(-1, dot / Math.hypot(x, y, z)))) / DEG;
}

/** Where the crosshair is relative to a point: positive x is right of it, positive y above it. */
export function aimError(view, eye, point, out = {}) {
  if (view.flat) {
    out.x = (view.x - point.x) * FLAT_DEGREES;
    out.y = (view.y - point.y) * FLAT_DEGREES;
    return out;
  }
  const x = point.x - eye.x;
  const y = point.y - eye.y;
  const z = point.z - eye.z;
  const yaw = Math.atan2(x, -z) / DEG;
  const pitch = Math.atan2(y, Math.hypot(x, z)) / DEG;
  out.x = ((((view.yaw - yaw) % 360) + 540) % 360) - 180;
  out.y = view.pitch - pitch;
  return out;
}

/** True when the whole sphere is on screen. fov is vertical. */
export function onScreen(view, eye, center, radius, fov, aspect) {
  // The whole 2D play area is always on screen.
  if (view.flat) return true;
  const x = center.x - eye.x;
  const y = center.y - eye.y;
  const z = center.z - eye.z;
  const sinYaw = Math.sin(view.yaw * DEG);
  const cosYaw = Math.cos(view.yaw * DEG);
  const sinPitch = Math.sin(view.pitch * DEG);
  const cosPitch = Math.cos(view.pitch * DEG);
  const right = x * cosYaw + z * sinYaw;
  const flat = x * sinYaw - z * cosYaw;
  const forward = flat * cosPitch + y * sinPitch;
  const up = y * cosPitch - flat * sinPitch;
  const tanY = Math.tan((fov * DEG) / 2);
  const tanX = tanY * aspect;
  // Distance from the center to each pair of screen edges must be at least the radius.
  return (
    forward > 0 &&
    (forward * tanX - Math.abs(right)) / Math.hypot(1, tanX) >= radius &&
    (forward * tanY - Math.abs(up)) / Math.hypot(1, tanY) >= radius
  );
}
