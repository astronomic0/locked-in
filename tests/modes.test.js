import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/core/config.js';
import { aimError } from '../src/core/geometry.js';
import { createRng } from '../src/core/rng.js';
import { MODES } from '../src/core/modes.js';
import { advanceTracking, createTracking, summarizeTracking } from '../src/core/tracking.js';
import { advanceSwitching, createSwitching, shootSwitching, summarizeSwitching } from '../src/core/switching.js';
import { createPrecision, shootPrecision, summarizePrecision } from '../src/core/precision.js';
import { advanceReaction, clickReaction, createReaction, interruptReaction, summarizeReaction } from '../src/core/reaction.js';

const { eye } = CONFIG;
const screen = { fov: 70, aspect: 1.6 };
const ahead = { yaw: 0, pitch: 0 };
const at = (target) => {
  const error = aimError(ahead, eye, target);
  return { yaw: -error.x, pitch: -error.y };
};

describe('tracking', () => {
  /** Mouse events every 8 ms follow the target; frames arrive at `hz`. */
  function track(hz) {
    const game = createTracking(4, ahead, screen);
    let view = ahead;
    let input = 8;
    for (let frame = 1; frame <= hz * 10; frame++) {
      const now = (frame * 1000) / hz;
      for (; input <= now; input += 8) {
        advanceTracking(game, input, view);
        view = at(game.targets[0]);
      }
      advanceTracking(game, now, view);
    }
    return summarizeTracking(game);
  }
  it('gives the same result at any frame rate', () => {
    const results = [30, 60, 144, 240].map(track);
    for (const result of results) expect(result).toEqual(results[0]);
    expect(results[0].onTarget).toBeGreaterThan(0.95);
  });
  it('keeps the target inside its area', () => {
    const game = createTracking(9, ahead, screen);
    const { area } = CONFIG.tracking;
    for (let t = 100; t <= 60_000; t += 100) {
      advanceTracking(game, t, ahead);
      const { x, y } = game.targets[0];
      expect(x >= area.minX && x <= area.maxX && y >= area.minY && y <= area.maxY).toBe(true);
    }
  });
  it('scores 100 per second on target', () => {
    const result = track(120);
    expect(result.score).toBe(Math.round(result.onTarget * 1000));
  });
  it('says when the crosshair trails the target', () => {
    const game = createTracking(4, ahead, screen);
    for (let t = 8; t <= 10_000; t += 8) {
      const { x, y, z, vx, vy } = game.targets[0];
      advanceTracking(game, t, at({ x: x - vx * 0.4, y: y - vy * 0.4, z }));
    }
    expect(summarizeTracking(game).observation).toMatch(/behind it/);
  });
});

/** Shoots every `every` ms for 30 s, aimed at a target with chance `skill`. */
function shootFor(create, shot, { every, skill, advance }) {
  const rng = createRng(11);
  const game = create(2, ahead, screen);
  for (let t = every; t < 30_000; t += every) {
    advance?.(game, t);
    const view = rng() < skill ? at(game.targets[0]) : { yaw: rng() * 60 - 30, pitch: rng() * 20 - 8 };
    shot(game, view, screen, t);
  }
  return game;
}

describe('target switching', () => {
  const play = (options) => summarizeSwitching(shootFor(createSwitching, shootSwitching, { ...options, advance: advanceSwitching }));
  it('kills after three hits and measures the switch', () => {
    const game = createSwitching(2, ahead, screen);
    const first = game.targets[0];
    for (const t of [100, 200, 300]) {
      advanceSwitching(game, t);
      shootSwitching(game, at(first), screen, t);
    }
    expect(game.kills).toBe(1);
    expect(game.targets[0]).not.toBe(first);
    advanceSwitching(game, 800);
    shootSwitching(game, at(game.targets[1]), screen, 800);
    expect(summarizeSwitching(game).switchTime).toBeCloseTo(0.5, 9);
  });
  it('never rewards spam clicking over aiming', () => {
    const aimer = play({ every: 500, skill: 0.9 });
    for (const every of [100, 50, 20]) expect(play({ every, skill: 0.05 }).score).toBeLessThan(aimer.score / 3);
  });
});

describe('precision', () => {
  const play = (options) => summarizePrecision(shootFor(createPrecision, shootPrecision, options), 30);
  it('punishes misses harder than flicking', () => {
    const game = createPrecision(2, ahead, screen);
    shootPrecision(game, at(game.targets[0]), screen);
    shootPrecision(game, ahead, screen);
    expect(summarizePrecision(game, 30).score).toBe(25);
    expect(MODES.flick.score(game)).toBe(50);
  });
  it('never rewards spam clicking over aiming', () => {
    const aimer = play({ every: 900, skill: 0.85 });
    for (const every of [100, 50, 20]) expect(play({ every, skill: 0.05 }).score).toBeLessThan(aimer.score / 3);
  });
});

describe('reaction', () => {
  /** Clicks `ms` after each color change, on a 240 Hz frame clock. */
  function react(ms, attempts = 10) {
    const game = createReaction(8, attempts);
    for (let now = 0; game.results.length < attempts && now < 100_000; now += 1) {
      if (now % 4 === 0) advanceReaction(game, now);
      if (game.go && now === game.goAt + ms) clickReaction(game, now);
    }
    return summarizeReaction(game);
  }
  it('measures from the frame that showed the change', () => {
    expect(react(230)).toMatchObject({ median: 230, best: 230, fouls: 0, score: 770, bestCombo: 10 });
  });
  it('counts early and impossibly fast clicks as fouls', () => {
    const game = createReaction(8, 5);
    clickReaction(game, 100);
    expect(game.results).toEqual([null]);
    advanceReaction(game, game.goAt);
    clickReaction(game, game.goAt + 40);
    expect(game.results).toEqual([null, null]);
  });
  it('gives nothing to spam clicking', () => {
    const game = createReaction(8, 10);
    for (let now = 0; game.results.length < 10; now += 50) {
      advanceReaction(game, now);
      clickReaction(game, now);
    }
    expect(summarizeReaction(game)).toMatchObject({ fouls: 10, score: 0 });
  });
  it('restarts the attempt after a pause', () => {
    const game = createReaction(8, 5);
    advanceReaction(game, game.goAt);
    interruptReaction(game, 5000);
    expect(game.go).toBe(false);
    expect(game.goAt).toBeGreaterThanOrEqual(5000 + CONFIG.reaction.minDelayMs);
  });
});
