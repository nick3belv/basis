import { it, expect } from 'vitest';
import { defaults, restoreWorkspace, shareUrl, type Workspace } from './workspace';
import { initialSystem, presets } from './features/systems/examples';
import { fromCells, fromEquation } from './features/systems/input';
import { operations } from './features/vectors/model';
import { reduceSystem } from './math/systems';
const base = 'https://example.org/basis?theme=dark#workspace';
function roundtrip(s: Workspace) {
  const url = new URL(shareUrl(base, s));
  expect(url.pathname + url.search).toBe('/basis?theme=dark');
  expect(url.hash).toMatch(/^#basis=1\.[\w-]+$/);
  return restoreWorkspace(url.hash);
}
it('retains notation, progress and layers with a full precision 3D rotation entry', () => {
  const s = defaults();
  s.dimension = 3;
  s.progress = 0.425;
  s.showSquare = false;
  s.showGrid = false;
  s.targets[3] = {
    matrix: [
      [Math.SQRT2 / 2, 1, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    presetId: null,
    notation: [
      ['√2/2', null, null],
      [null, null, null],
      [null, null, null],
    ],
  };
  expect(roundtrip(s)).toEqual(s);
});
it.each(operations)('preserves unicode vector inputs and %s', (operation) => {
  const s = defaults();
  s.mode = 'Vectors';
  s.drafts[2] = { operation, u: '⟨⅓, −π⟩', v: '(1, √2)', k: '−1/3' };
  expect(roundtrip(s)).toEqual(s);
});
it.each([2, 3] as const)('round trips every step and preset in %iD', (n) => {
  const s = defaults();
  s.mode = 'Systems';
  s.dimension = n;
  presets.forEach((_, i) => {
    const system = initialSystem(n, i);
    reduceSystem(system.rows.map((r) => r.values!)).steps.forEach((_, step) => {
      s.systems[n] = { ...system, step };
      expect(roundtrip(s)).toEqual(s);
    });
  });
});
it('retains mixed equations and cell edits without serializing Rational objects', () => {
  const s = defaults();
  s.mode = 'Systems';
  s.systems[2] = {
    rows: [fromEquation('x + ⅓y = π', 2), fromCells(['1/2', '−1', '3.50'])],
    step: 1,
    preset: -1,
  };
  expect(roundtrip(s)).toEqual(s);
});
it('discards malformed or unsupported links without applying partial changes', () => {
  for (const hash of [
    '',
    '#workspace',
    '#basis=2.foo',
    '#basis=1.%%%',
    '#basis=1.A',
    '#basis=1.' + 'x'.repeat(33000),
  ])
    expect(restoreWorkspace(hash)).toEqual(defaults());
  for (const invalid of [
    { dimension: '3' },
    { mode: 'test' },
    { m3: [[1]] },
    {
      m2: [
        [1, 2],
        [1, 11],
      ],
    },
    { m2: 'bogus' },
    { progress: 2 },
    { grid: 0 },
    { explorer: { ...defaults().explorer, column: 'false' } },
    { explorer: { ...defaults().explorer, probes: { 2: '(0, 1)', 3: '(1,2)' } } },
    { explorer: { ...defaults().explorer, probes: { 2: 0, 3: 2 } } },
    { v2: { ...defaults().drafts[2], operation: 'eval' } },
    { v3: { ...defaults().drafts[3], v: '(1,2)' } },
    { s2: { rows: ['z=3'], step: 0 } },
    { s2: { rows: [], step: 0 } },
    { s3: { rows: 0, step: 999 } },
    { s3: { rows: 0, step: 0.3 } },
    { s3: { rows: 9, step: 0 } },
  ]) {
    const raw = JSON.stringify({ mode: 'Systems', dimension: 3, ...invalid });
    expect(
      restoreWorkspace(
        '#basis=1.' +
          btoa(String.fromCharCode(...new TextEncoder().encode(raw)))
            .replaceAll('+', '-')
            .replaceAll('/', '_')
            .replace(/=+$/, ''),
      ),
    ).toEqual(defaults());
  }
});
it('does not copy invalid active inputs or let an unfinished hidden draft block sharing', () => {
  const s = defaults();
  s.drafts[2].v = '(';
  expect(roundtrip(s)).toEqual(defaults());
  s.mode = 'Vectors';
  expect(() => roundtrip(s)).toThrow();
});

it('preserves version 1 links and rejects impossible eigenvalue or vector selections', () => {
  const state = defaults();
  expect(
    restoreWorkspace(
      '#basis=1.eyJtb2RlIjoiU3lzdGVtcyIsImRpbWVuc2lvbiI6MywiczMiOnsicm93cyI6MCwic3RlcCI6Mn19',
    ).systems[3].step,
  ).toBe(2);
  state.eigen = { open: true, index: 1, vector: 0, progress: 0.5 };
  expect(roundtrip(state)).toEqual(state);
  for (const bad of [
    { index: 2 },
    { index: 0.4 },
    { vector: 1 },
    { progress: 1.01 },
    { progress: -1 },
  ]) {
    expect(roundtrip({ ...state, eigen: { ...state.eigen, ...bad } })).toEqual(defaults());
  }
  state.explorer.open = true;
  expect(roundtrip(state)).toEqual(defaults());
});
