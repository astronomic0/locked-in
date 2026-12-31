import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/core/config.js';
import { aimError, aimsAt, angleTo, onScreen } from '../src/core/geometry.js';
import { createFlick, observe, shoot, summarize } from '../src/core/flick.js';
import { begin, createRun, tick } from '../src/core/run.js';
import { createRng } from '../src/core/rng.js';
import { score } from '../src/core/score.js';

const { eye, flick } = CONFIG;
const screen = { fov: 70, aspect: 1.6 };
const ahead = { yaw: 0, pitch: 0 };
/** The view that points exactly at a position. */
const at = (target) => {
  const error = aimError(ahead, eye, target);
  return { yaw: -error.x, pitch: -error.y };
};

describe('hits', () => {
  const target = { x: 0, y: eye.y, z: -10 };
  const edge = (Math.asin(0.35 / 10) * 180) / Math.PI;
  it('hits just inside the edge and misses just outside', () => {
    expect(aimsAt({ yaw: edge - 0.001, pitch: 0 }, eye, target, 0.35)).toBe(true);
    expect(aimsAt({ yaw: edge + 0.001, pitch: 0 }, eye, target, 0.35)).toBe(false);
    expect(aimsAt({ yaw: 0, pitch: -edge + 0.001 }, eye, target, 0.35)).toBe(true);
    expect(aimsAt({ yaw: 0, pitch: -edge - 0.001 }, eye, target, 0.35)).toBe(false);
  });
  it('does not hit a target behind the player', () => {
    expect(aimsAt({ yaw: 180, pitch: 0 }, eye, target, 0.35)).toBe(false);
  });
});

describe('spawning', () => {
  it('never overlaps, leaves the screen or lands under the crosshair', () => {
    for (const shape of [screen, { fov: 40, aspect: 1 }]) {
      const game = createFlick(1, ahead, shape);
      let view = ahead;
      for (let i = 0; i < 500; i++) {
        const index = i % flick.targets;
        view = at(game.targets[index]);
        expect(shoot(game, view, shape)).toBe(true);
        const fresh = game.targets[index];
        expect(onScreen(view, eye, fresh, flick.radius, shape.fov, shape.aspect)).toBe(true);
        expect(angleTo(view, eye, fresh)).toBeGreaterThan(flick.crosshairMargin);
        for (const other of game.targets) {
          if (other !== fresh) expect(Math.hypot(other.x - fresh.x, other.y - fresh.y)).toBeGreaterThan(flick.radius * 2);
        }
      }
    }
  });
  it('repeats with the same seed', () => {
    expect(createFlick(7, ahead, screen).targets).toEqual(createFlick(7, ahead, screen).targets);
  });
});

/** Plays a 30 s run: one shot every `every` ms, aimed with chance `skill`, otherwise random. */
function play({ hz, every, skill, seed = 3 }) {
  const rng = createRng(seed + 100);
  const game = createFlick(seed, ahead, screen);
  const run = createRun();
  begin(run, 0, 30_000);
  let shotAt = 3000 + every;
  for (let frame = 0; run.state !== 'done'; frame++) {
    const now = (frame * 1000) / hz;
    while (shotAt <= now) {
      tick(run, shotAt);
      const view = rng() < skill ? at(game.targets[0]) : { yaw: rng() * 60 - 30, pitch: rng() * 20 - 8 };
      if (run.state === 'running') shoot(game, view, screen);
      shotAt += every;
    }
    tick(run, now);
  }
  return summarize(game, 30);
}

describe('scoring', () => {
  it('is hits x 100 x accuracy', () => {
    expect(score(90, 100)).toBe(8100);
    expect(score(60, 1200)).toBe(300);
    expect(score(0, 0)).toBe(0);
  });
  it('does not depend on the frame rate', () => {
    const results = [30, 60, 144, 240].map((hz) => play({ hz, every: 137, skill: 0.8 }));
    for (const result of results) expect(result).toEqual(results[0]);
  });
  it('never rewards spam clicking over aiming', () => {
    const aimer = play({ hz: 120, every: 650, skill: 0.9 });
    for (const every of [100, 50, 20]) {
      for (const skill of [0, 0.05]) {
        expect(play({ hz: 120, every, skill }).score).toBeLessThan(aimer.score / 3);
      }
    }
    // The same hits with extra clicks score less.
    expect(score(40, 120)).toBeLessThan(score(40, 44));
  });
});

describe('observation', () => {
  const misses = (x, y) => ({ shots: 20, hits: 10, misses: Array.from({ length: 10 }, () => ({ x, y })) });
  it('names the side the misses land on', () => {
    expect(observe(misses(-2, 0))).toBe('10 of 10 misses landed left of the target.');
    expect(observe(misses(0, 2))).toBe('10 of 10 misses landed above the target.');
  });
  it('records which side a real miss landed on', () => {
    const game = createFlick(5, ahead, screen);
    const view = at(game.targets[0]);
    shoot(game, { yaw: view.yaw - 2, pitch: view.pitch }, screen);
    expect(game.misses[0].x).toBeLessThan(0);
  });
  it('does not invent a pattern from too little data', () => {
    expect(observe({ shots: 3, hits: 1, misses: [{ x: -1, y: 0 }] })).toBe('Too few misses to show a pattern.');
  });
});
