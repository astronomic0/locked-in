import { describe, expect, it } from 'vitest';
import { BLOCK_SIDE, readLook } from '../src/core/look.js';
import { exportData, parseImport } from '../src/core/records.js';
import { readSettings } from '../src/core/settings.js';

describe('look settings', () => {
  it('gives old saves the defaults', () => {
    expect(readSettings({ device: 'trackpad' }).look).toEqual(readLook(null));
    expect(readLook(null)).toMatchObject({ theme: 'system', shape: 'sphere', accent: null, muted: false });
  });
  it('repairs damaged values', () => {
    const look = readLook({ theme: 'neon', shape: 'star', accent: 'red;}', volume: 9, crosshair: { style: 'x', size: 999, gap: 'wide', opacity: 0 } });
    expect(look).toMatchObject({ theme: 'system', shape: 'sphere', accent: null, volume: 1 });
    expect(look.crosshair).toMatchObject({ style: 'dot', size: 20, gap: 4, opacity: 0.2 });
  });
  it('survives export and import', () => {
    const settings = readSettings({ look: { theme: 'dark', shape: 'block', targetColor: '#00ff88', crosshair: { style: 'cross' } } });
    expect(parseImport(exportData([], settings)).settings.look).toEqual(settings.look);
  });
  it('draws a block with the same area as the round target', () => {
    expect(BLOCK_SIDE ** 2).toBeCloseTo(Math.PI, 12);
  });
});
