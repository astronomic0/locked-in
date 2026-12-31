import { describe, expect, it } from 'vitest';
import { applyMove, cm360, degPerCountFromCm360, degPerCountFromCounts, evaluateCalibration, scaleFromMatch, sensitivityToSlider, sliderToSensitivity } from '../src/core/aim.js';

describe('rotation', () => {
  it('turns exactly counts x degrees per count', () => {
    const view = { yaw: 0, pitch: 0 };
    applyMove(view, 100, -50, 0.05);
    expect(view).toEqual({ yaw: 5, pitch: 2.5 });
  });
  it('gives the same turn however the counts are split into events', () => {
    const view = { yaw: 0, pitch: 0 };
    for (let i = 0; i < 1000; i++) applyMove(view, 3, 0, 0.12);
    expect(view.yaw).toBeCloseTo(360, 9);
  });
  it('clamps pitch just short of straight up and down', () => {
    const view = { yaw: 0, pitch: 0 };
    applyMove(view, 0, -1e6, 0.05);
    expect(view.pitch).toBe(89.9);
    applyMove(view, 0, 1e6, 0.05);
    expect(view.pitch).toBe(-89.9);
  });
});

describe('sensitivity', () => {
  it('converts counts per 360', () => {
    expect(degPerCountFromCounts(7200)).toBe(0.05);
  });
  it('converts cm/360 and back', () => {
    const dpc = degPerCountFromCm360(25.4, 800);
    expect(dpc).toBeCloseTo(360 / 8000, 12);
    expect(cm360(dpc, 800)).toBeCloseTo(25.4, 9);
  });
  it('round-trips the slider', () => {
    expect(sliderToSensitivity(sensitivityToSlider(0.044))).toBeCloseTo(0.044, 12);
  });
});

describe('360 setup', () => {
  it('averages consistent attempts in either direction', () => {
    const result = evaluateCalibration([-7100, 7300, 7200]);
    expect(result.average).toBe(7200);
    expect(result.degPerCount).toBe(0.05);
    expect(result.consistent).toBe(true);
  });
  it('allows a 5% difference and warns above it', () => {
    expect(evaluateCalibration([975, 1000, 1025]).consistent).toBe(true);
    expect(evaluateCalibration([970, 1000, 1030]).consistent).toBe(false);
  });
});

describe('Rivals values', () => {
  const match = { degPerCount: 0.05, roblox: 0.36, percent: 65 };
  it('keeps the measured value when nothing changes', () => {
    expect(scaleFromMatch(match, 0.36, 65)).toBeCloseTo(0.05, 12);
  });
  it('scales with both settings', () => {
    expect(scaleFromMatch(match, 0.72, 65)).toBeCloseTo(0.1, 12);
    expect(scaleFromMatch(match, 0.36, 32.5)).toBeCloseTo(0.025, 12);
  });
});
