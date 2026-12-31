import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/core/config.js';
import { moveCursor, pixelsPerUnit, unitsPerCount } from '../src/core/flat.js';
import { aimError, aimsAt } from '../src/core/geometry.js';
import { createRng } from '../src/core/rng.js';
import { MODES } from '../src/core/modes.js';
import { advanceTracking, createTracking, summarizeTracking } from '../src/core/tracking.js';

const { eye, flat } = CONFIG;
const screen = { fov: 70, aspect: 1.6 };
const center = { flat: true, x: flat.centerX, y: flat.centerY };
const at = (target) => ({ flat: true, x: target.x, y: target.y });

describe('2D cursor', () => {
  it('matches the 3D on-screen distance near the center', () => {
    const [width, height] = [1600, 1000];
    const pixels = 10 * unitsPerCount(0.05, 70, width, height) * pixelsPerUnit(width, height);
    const in3d = (Math.tan((0.5 * Math.PI) / 180) / Math.tan((35 * Math.PI) / 180)) * (height / 2);
    expect(pixels).toBeCloseTo(in3d, 2);
  });
  it('moves with the mouse and stops at the edges', () => {
    const view = { ...center };
    moveCursor(view, 10, -10, 0.1);
    expect(view.x).toBeCloseTo(1, 12);
    expect(view.y).toBeCloseTo(flat.centerY + 1, 12);
    moveCursor(view, 1e6, 1e6, 0.1);
    expect(view.x).toBe(flat.width / 2);
    expect(view.y).toBeCloseTo(flat.centerY - flat.height / 2, 12);
  });
  it('hits just inside a circle and misses just outside', () => {
    const target = { x: 1, y: 2, z: -10 };
    expect(aimsAt({ flat: true, x: 1.349, y: 2 }, eye, target, 0.35)).toBe(true);
    expect(aimsAt({ flat: true, x: 1.351, y: 2 }, eye, target, 0.35)).toBe(false);
    expect(aimError({ flat: true, x: 0, y: 3 }, eye, target).x).toBeLessThan(0);
    expect(aimError({ flat: true, x: 0, y: 3 }, eye, target).y).toBeGreaterThan(0);
  });
});

describe('2D modes', () => {
  it('spawns inside the play area, apart and away from the cursor', () => {
    for (const id of ['flick', 'switching', 'precision']) {
      const mode = MODES[id];
      const game = mode.create(3, center, screen);
      for (const target of game.targets) {
        expect(Math.abs(target.x - flat.centerX) + mode.radius).toBeLessThan(flat.width / 2);
        expect(Math.abs(target.y - flat.centerY) + mode.radius).toBeLessThan(flat.height / 2);
        expect(Math.hypot(target.x - center.x, target.y - center.y)).toBeGreaterThan(mode.radius);
      }
    }
  });
  it('tracks the same at any frame rate', () => {
    const results = [30, 60, 240].map((hz) => {
      const game = createTracking(4, center, screen);
      let view = center;
      let input = 8;
      for (let frame = 1; frame <= hz * 5; frame++) {
        const now = (frame * 1000) / hz;
        for (; input <= now; input += 8) {
          advanceTracking(game, input, view);
          view = at(game.targets[0]);
        }
        advanceTracking(game, now, view);
      }
      return summarizeTracking(game);
    });
    for (const result of results) expect(result).toEqual(results[0]);
    expect(results[0].onTarget).toBeGreaterThan(0.95);
  });
  it('never rewards spam clicking over aiming', () => {
    for (const id of ['flick', 'switching', 'precision']) {
      const mode = MODES[id];
      const play = (every, skill) => {
        const rng = createRng(11);
        const game = mode.create(2, center, screen);
        for (let t = every; t < 30_000; t += every) {
          mode.advance?.(game, t, center);
          const view =
            rng() < skill ? at(game.targets[0]) : { flat: true, x: rng() * 12 - 6, y: rng() * 4 + 0.6 };
          mode.shoot(game, view, screen, t);
        }
        return mode.score(game);
      };
      const aimer = play(700, 0.9);
      for (const every of [100, 50, 20]) expect(play(every, 0.05)).toBeLessThan(aimer / 3);
    }
  });
});
