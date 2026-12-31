import { CONFIG } from './config.js';
import { clamp } from './aim.js';

const { width, height, centerX, centerY } = CONFIG.flat;

/** Screen pixels per unit when the play area is fitted into the window. */
export const pixelsPerUnit = (screenWidth, screenHeight) => Math.min(screenWidth / width, screenHeight / height);

/**
 * Cursor travel per mouse count, chosen so a small movement covers the same screen distance
 * as it does at the center of the 3D view with the same sensitivity and FOV.
 */
export function unitsPerCount(degPerCount, fov, screenWidth, screenHeight) {
  const pixelsPerRadian = screenHeight / 2 / Math.tan((fov * Math.PI) / 360);
  return (degPerCount * (Math.PI / 180) * pixelsPerRadian) / pixelsPerUnit(screenWidth, screenHeight);
}

/** Mutates the view, like applyMove. Mouse y grows downward. */
export function moveCursor(view, dx, dy, perCount) {
  view.x = clamp(view.x + dx * perCount, centerX - width / 2, centerX + width / 2);
  view.y = clamp(view.y - dy * perCount, centerY - height / 2, centerY + height / 2);
}
