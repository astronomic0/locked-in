import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CONFIG } from '../src/core/config.js';
import { MODES } from '../src/core/modes.js';
import { modeRank, overallRank, position, rankName } from '../src/core/ranks.js';
import { makeRecord, readRun } from '../src/core/records.js';
import { dayKey, streaks } from '../src/core/streak.js';

const now = Date.parse('2026-12-31T12:00:00Z');
const run = (score, extra = {}) => ({
  date: new Date(now).toISOString(), device: 'mouse', dimension: '3d', mode: 'flick', length: 60, score, rawInput: true, ...extra,
});
const mouse = { device: 'mouse', dimension: '3d', mode: 'flick' };
const three = (score, extra) => [run(score, extra), run(score, extra), run(score, extra)];

describe('rank edges', () => {
  const name = (score) => rankName(position('flick', score));
  it('changes exactly at each boundary', () => {
    expect(name(0)).toBe('Bronze III');
    expect(name(2499)).toBe('Bronze III');
    expect(name(2500)).toBe('Bronze II');
    expect(name(3499)).toBe('Bronze I');
    expect(name(3500)).toBe('Silver III');
    expect(name(11499)).toBe('Master I');
    expect(name(11500)).toBe('Locked In');
    expect(name(99999)).toBe('Locked In');
  });
  it('has rising thresholds for every mode', () => {
    for (const mode of Object.keys(MODES)) {
      const floors = CONFIG.ranks.thresholds[mode];
      expect(floors).toHaveLength(7);
      expect([...floors].sort((a, b) => a - b)).toEqual(floors);
    }
  });
});

describe('mode and overall rank', () => {
  it('averages the best 3 runs', () => {
    expect(modeRank([run(100), run(5000), run(6000), run(7000)], mouse, now).score).toBe(6000);
    expect(modeRank([run(5000)], mouse, now)).toEqual({ place: null, needed: 2 });
  });
  it('counts only the last 30 days', () => {
    const ago = (ms) => ({ date: new Date(now - ms).toISOString() });
    const month = 30 * 24 * 60 * 60 * 1000;
    expect(modeRank(three(5000, ago(month)), mouse, now).needed).toBe(0);
    expect(modeRank(three(5000, ago(month + 1)), mouse, now).needed).toBe(3);
  });
  it('ignores other lengths, devices, views and unraw mouse runs', () => {
    for (const extra of [{ length: 30 }, { device: 'trackpad' }, { dimension: '2d' }, { rawInput: false }]) {
      expect(modeRank(three(5000, extra), mouse, now).needed).toBe(3);
    }
    const trackpad = three(5000, { device: 'trackpad', rawInput: false });
    expect(modeRank(trackpad, { ...mouse, device: 'trackpad' }, now).needed).toBe(0);
  });
  it('needs all five modes for an overall rank', () => {
    const all = Object.keys(MODES).flatMap((mode) =>
      three(CONFIG.ranks.thresholds[mode][2], { mode, length: mode === 'reaction' ? 10 : 60 }),
    );
    expect(overallRank(all.slice(3), mouse, now)).toMatchObject({ place: null, ranked: 4 });
    expect(rankName(overallRank(all, mouse, now).place)).toBe('Gold III');
  });
});

describe('daily streak', () => {
  let zone;
  beforeAll(() => {
    zone = process.env.TZ;
    process.env.TZ = 'America/New_York';
  });
  afterAll(() => {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  });
  const on = (local) => ({ date: new Date(local).toISOString(), day: dayKey(new Date(local)) });

  it('splits days at local midnight', () => {
    const runs = [on('2026-03-01T23:59:59'), on('2026-03-02T00:00:01')];
    expect(streaks(runs, new Date('2026-03-02T12:00:00'))).toEqual({ current: 2, best: 2 });
  });
  it('lasts through the next day, then ends', () => {
    const runs = [on('2026-05-01T10:00:00'), on('2026-05-02T10:00:00')];
    expect(streaks(runs, new Date('2026-05-03T23:59:00')).current).toBe(2);
    expect(streaks(runs, new Date('2026-05-04T00:01:00'))).toEqual({ current: 0, best: 2 });
  });
  it.each([
    ['spring forward', ['2026-03-07T23:30:00', '2026-03-08T23:30:00', '2026-03-09T00:30:00']],
    ['fall back', ['2026-10-31T23:30:00', '2026-11-01T01:30:00', '2026-11-02T00:30:00']],
  ])('counts 3 days across daylight saving (%s)', (_, times) => {
    expect(streaks(times.map(on), new Date(times.at(-1))).current).toBe(3);
  });
  it('keeps the recorded day when the time zone changes', () => {
    const runs = [on('2026-06-01T23:00:00'), on('2026-06-02T09:00:00')];
    process.env.TZ = 'Asia/Tokyo';
    expect(streaks(runs, new Date('2026-06-02T23:00:00'))).toEqual({ current: 2, best: 2 });
    process.env.TZ = 'America/New_York';
  });
  it('counts several runs in a day once, and older saves without a day', () => {
    const old = { date: new Date('2026-07-01T10:00:00').toISOString() };
    expect(streaks([old, old, on('2026-07-02T10:00:00')], new Date('2026-07-02T20:00:00'))).toEqual({ current: 2, best: 2 });
    expect(streaks([], new Date())).toEqual({ current: 0, best: 0 });
  });
  it('stores the day with a run and keeps it through import', () => {
    const record = makeRecord({ score: 1, bestCombo: 0, ...mouse, length: 60, sensitivity: 0.05, fov: 70, rawInput: true, configVersion: 1 }, 'a', '2026-12-31T02:00:00.000Z');
    expect(record.day).toBe('2026-12-30');
    expect(readRun(record).day).toBe('2026-12-30');
    expect(readRun({ ...record, day: 'today' })).toBeNull();
  });
});
