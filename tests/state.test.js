import { describe, expect, it } from 'vitest';
import { begin, createRun, elapsed, pause, secondsLeft, startCountdown, tick } from '../src/core/run.js';
import { loadSettings, readSettings, saveSettings } from '../src/core/settings.js';

describe('pause and resume', () => {
  it('counts down 3 seconds by time, not frames', () => {
    const run = createRun();
    startCountdown(run, 1000);
    expect(secondsLeft(run, 1000)).toBe(3);
    tick(run, 3999);
    expect(run.state).toBe('countdown');
    tick(run, 4000);
    expect(run.state).toBe('running');
  });
  it('restarts the full countdown after a pause', () => {
    const run = createRun();
    startCountdown(run, 0);
    pause(run, 100);
    tick(run, 10_000);
    expect(run.state).toBe('paused');
    startCountdown(run, 10_000);
    expect(secondsLeft(run, 10_000)).toBe(3);
  });
  it('does not pause when nothing is running', () => {
    const run = createRun();
    pause(run, 0);
    expect(run.state).toBe('idle');
  });
  it('freezes the timer while paused and ends on time', () => {
    const run = createRun();
    begin(run, 0, 30_000);
    pause(run, 13_000); // 10 s played
    expect(elapsed(run, 90_000)).toBe(10_000);
    startCountdown(run, 100_000);
    tick(run, 122_999);
    expect(run.state).toBe('running');
    tick(run, 123_000);
    expect(run.state).toBe('done');
    expect(elapsed(run, 200_000)).toBe(30_000);
  });
});

describe('device profiles', () => {
  const memory = () => {
    const map = new Map();
    return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
  };
  it('keeps mouse and trackpad separate', () => {
    const storage = memory();
    const settings = loadSettings(storage);
    settings.profiles.trackpad.degPerCount = 0.2;
    saveSettings(storage, settings);
    const { profiles } = loadSettings(storage);
    expect(profiles.trackpad.degPerCount).toBe(0.2);
    expect(profiles.mouse.degPerCount).toBe(0.05);
  });
  it('repairs damaged data', () => {
    const settings = readSettings({ device: 'pen', fov: 500, profiles: { mouse: { degPerCount: 'fast', dpi: -1 } } });
    expect(settings.device).toBe('mouse');
    expect(settings.fov).toBe(120);
    expect(settings.profiles.mouse).toEqual({ roblox: null, percent: null, match: null, degPerCount: 0.05, dpi: null });
    expect(loadSettings({ getItem: () => '{oops' }).fov).toBe(70);
  });
});
