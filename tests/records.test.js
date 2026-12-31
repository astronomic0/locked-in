import { describe, expect, it } from 'vitest';
import { compare, exportData, filterRuns, makeRecord, movingAverage, parseImport, readRun } from '../src/core/records.js';
import { readSettings } from '../src/core/settings.js';

const run = (id, score, extra = {}) => ({
  id, date: `2026-12-${String(id).padStart(2, '0')}T12:00:00.000Z`, device: 'mouse', dimension: '3d', mode: 'flick',
  length: 60, score, measures: { hits: 10, timePerHit: null }, bestCombo: 3, sensitivity: 0.05, fov: 70,
  rawInput: true, configVersion: 1, ...extra,
  id: String(id),
});

describe('records', () => {
  it('stores the measures apart from the run details', () => {
    const { measures, ...rest } = makeRecord(
      { score: 5, bestCombo: 2, hits: 4, shots: 5, observation: 'x', device: 'mouse', dimension: '2d', mode: 'flick', length: 30, sensitivity: 0.05, fov: 70, rawInput: false, configVersion: 1 },
      'a', '2026-12-31T00:00:00.000Z',
    );
    expect(measures).toEqual({ hits: 4, shots: 5 });
    expect(readRun({ ...rest, measures })).not.toBeNull();
  });
  it('never mixes device, 2D or 3D, mode or length', () => {
    const runs = [run(1, 10), run(2, 20, { device: 'trackpad' }), run(3, 30, { dimension: '2d' }), run(4, 40, { mode: 'precision' }), run(5, 50, { length: 30 })];
    expect(filterRuns(runs, run(9, 0)).map((r) => r.score)).toEqual([10]);
  });
  it('compares with the best and the last 10 runs', () => {
    const earlier = [run(1, 1000), ...Array.from({ length: 10 }, (_, i) => run(i + 2, 100))];
    expect(compare(earlier, run(20, 150))).toEqual({ best: -850, recent: 50, count: 10 });
    expect(compare([], run(20, 150))).toBeNull();
  });
  it('averages up to five runs', () => {
    expect(movingAverage([10, 20, 30, 40, 50, 60])).toEqual([10, 15, 20, 25, 30, 40]);
  });
});

describe('import', () => {
  const file = (changes = {}) => JSON.stringify({ app: 'locked-in', format: 1, settings: {}, runs: [run(1, 10)], ...changes });
  it('reads back what was exported', () => {
    const settings = readSettings({ device: 'trackpad' });
    expect(parseImport(exportData([run(1, 10)], settings))).toEqual({ runs: [run(1, 10)], settings });
  });
  it.each([
    ['not JSON', '{oops'],
    ['another app', file({ app: 'other' })],
    ['a newer format', file({ format: 2 })],
    ['no runs', file({ runs: undefined })],
    ['an unknown mode', file({ runs: [run(1, 10, { mode: 'constructor' })] })],
    ['a length the mode lacks', file({ runs: [run(1, 10, { length: 5 })] })],
    ['a text score', file({ runs: [run(1, '10')] })],
    ['a negative score', file({ runs: [run(1, -1)] })],
    ['a bad date', file({ runs: [run(1, 10, { date: 'soon' })] })],
    ['text in the measures', file({ runs: [run(1, 10, { measures: { hits: '<b>' } })] })],
    ['a repeated run', file({ runs: [run(1, 10), run(1, 10)] })],
    ['one bad run among good ones', file({ runs: [run(1, 10), null] })],
  ])('rejects %s', (_, text) => {
    expect(() => parseImport(text)).toThrow();
  });
  it('drops unknown fields', () => {
    expect(parseImport(file({ runs: [{ ...run(1, 10), extra: 1 }] })).runs[0]).not.toHaveProperty('extra');
  });
});
