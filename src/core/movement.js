import { CONFIG } from './config.js';

const TAU = Math.PI * 2;

export function makeMover(rng, position) {
  const heading = rng() * TAU;
  return { ...position, heading, wanted: heading, turnIn: 0, vx: 0, vy: 0 };
}

/** Advances one target by a fixed step, turning smoothly and bouncing off the area's edges. */
export function moveTarget(rng, target, spec, seconds) {
  const { turnMin, turnMax, turnRate } = CONFIG.movement;
  const { area, speed } = spec;
  target.turnIn -= seconds;
  if (target.turnIn <= 0) {
    target.turnIn = turnMin + rng() * (turnMax - turnMin);
    target.wanted = rng() * TAU;
  }
  const difference = Math.atan2(Math.sin(target.wanted - target.heading), Math.cos(target.wanted - target.heading));
  target.heading += Math.sign(difference) * Math.min(Math.abs(difference), turnRate * seconds);
  target.vx = Math.cos(target.heading) * speed;
  target.vy = Math.sin(target.heading) * speed;
  target.x += target.vx * seconds;
  target.y += target.vy * seconds;
  if (target.x < area.minX || target.x > area.maxX) {
    target.x = Math.min(area.maxX, Math.max(area.minX, target.x));
    target.heading = target.wanted = Math.PI - target.heading;
    target.vx = -target.vx;
  }
  if (target.y < area.minY || target.y > area.maxY) {
    target.y = Math.min(area.maxY, Math.max(area.minY, target.y));
    target.heading = target.wanted = -target.heading;
    target.vy = -target.vy;
  }
}
