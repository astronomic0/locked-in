// Appearance and sound settings. None of them changes hit areas or scores.

export const THEMES = ['system', 'light', 'dark'];
export const SHAPES = ['sphere', 'block'];
export const CROSSHAIRS = ['dot', 'cross', 'circle'];
export const CROSSHAIR_RANGES = {
  size: { min: 1, max: 20, default: 4 },
  thickness: { min: 1, max: 6, default: 2 },
  gap: { min: 0, max: 16, default: 4 },
  outline: { min: 0, max: 3, default: 0 },
  opacity: { min: 0.2, max: 1, default: 1 },
};
/** A block's side, in target radii, so it covers the same area as the round target. */
export const BLOCK_SIDE = Math.sqrt(Math.PI);

/** Turns anything into a valid look. A color of null follows the theme. */
export function readLook(data) {
  const choice = (value, options) => (options.includes(value) ? value : options[0]);
  const color = (value) => (/^#[0-9a-f]{6}$/i.test(value) ? value : null);
  const within = (value, { min, max, default: fallback }) =>
    Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  const crosshair = data?.crosshair;
  return {
    theme: choice(data?.theme, THEMES),
    accent: color(data?.accent),
    targetColor: color(data?.targetColor),
    shape: choice(data?.shape, SHAPES),
    crosshair: {
      style: choice(crosshair?.style, CROSSHAIRS),
      color: color(crosshair?.color),
      ...Object.fromEntries(Object.entries(CROSSHAIR_RANGES).map(([key, range]) => [key, within(crosshair?.[key], range)])),
    },
    volume: within(data?.volume, { min: 0, max: 1, default: 0.5 }),
    muted: data?.muted === true,
  };
}
