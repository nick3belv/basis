import { expect, it, describe } from 'vitest';
import { Rational, ONE, ZERO, type Augmented } from './rational';
import { applyOperation, reduceSystem } from './systems';
import {
  parseCoefficient,
  parseEquation,
  pasteSystem,
  equationText,
} from '../features/systems/input';
import { initialSystem, presets } from '../features/systems/examples';
import { systemGeometry } from '../features/systems/geometry';

function solve(...rows: number[][]) {
  return reduceSystem(rows.map((r) => r.map((x) => new Rational(x))));
}
const strings = (a: Augmented) => a.map((row) => row.map(String));
describe('equations and exact fractions', () => {
  it.each([
    ['2x + 3y = 5', ['2', '3', '5']],
    ['(-1/2)x + y = 2', ['-1/2', '1', '2']],
    ['x = y − 1/2', ['1', '-1', '-1/2']],
    ['3 − 2y = x/4 + y', ['-1/4', '-3', '-3']],
    ['(1/2)x + ⅔ y = −1½', ['1/2', '2/3', '-3/2']],
    ['x + x + .5 = 2.5 + y', ['2', '-1', '2']],
    ['1e-12x − 0.01y = 0', ['1/1000000000000', '-1/100', '0']],
    ['0 = 0', ['0', '0', '0']],
    ['√4 x + 0.3y = 1/3', ['2', '3/10', '1/3']],
    ['0.1x + 0.2x = .3x', ['0', '0', '0']],
  ] as const)('reads %s', (s, expected) => {
    const parsed = parseEquation(s, 2)!;
    expect(parsed.row.map(String)).toEqual(expected);
    expect(parseEquation(equationText(parsed.row), 2)?.row).toEqual(parsed.row);
  });
  it.each([
    'x + = 2',
    'x =',
    'x^2 = 1',
    'xy = 2',
    '1/x = y',
    'x = 1/0',
    'z = 2',
    'x = y = 2',
    'x − −y = 0',
    'x + y',
    'x/0 = 1',
    'x = Infinity',
    'x = NaN',
    'x = 1e999',
  ])('rejects %s', (s) => expect(parseEquation(s, 2)).toBeNull());
  it('handles approximations explicitly', () => {
    const c = parseEquation('πx + √2y = e', 2)!;
    expect(c.approximate).toBe(true);
    expect(c.row.map((x) => x.toNumber())).toEqual([Math.PI, Math.SQRT2, Math.E]);
    expect(parseCoefficient('1/3')?.approximate).toBe(false);
    expect(parseCoefficient('1/0')).toBeNull();
    expect(parseEquation('2πx = π', 2)?.row[0]).toEqual(c.row[0].mul(new Rational(2)));
  });
  it('pastes whole systems in either form', () => {
    const a = pasteSystem('1 2 | 3\n0 1 | 2', 2)!;
    expect(a.map((x) => x.values)).toEqual(
      pasteSystem('x + 2y = 3; y = 2', 2)?.map((x) => x.values),
    );
    expect(pasteSystem('1 2 | 3', 3)).toBeNull();
  });
  it('normalizes signs and protects undefined division', () => {
    expect(String(new Rational(6, -9))).toBe('-2/3');
    expect(() => ONE.div(ZERO)).toThrow();
    expect(() => reduceSystem([])).toThrow();
    expect(() => reduceSystem([[ONE, ZERO], [ONE]])).toThrow();
    expect(() => applyOperation([[ONE, ZERO]], { type: 'scale', row: 0, factor: ZERO })).toThrow();
  });
});

describe('Gaussian elimination', () => {
  it('records swaps, scaling, forward elimination and backward substitution', () => {
    const r = solve([0, 2, 4], [2, 3, 5]);
    expect(r.steps.map((step) => step.operation?.type)).toEqual([
      undefined,
      'swap',
      'scale',
      'scale',
      'add',
    ]);
    expect(strings(r.ref)).toEqual([
      ['1', '3/2', '5/2'],
      ['0', '1', '2'],
    ]);
    expect(strings(r.rref)).toEqual([
      ['1', '0', '-1/2'],
      ['0', '1', '2'],
    ]);
    expect(r.particular?.map(String)).toEqual(['-1/2', '2']);
  });
  it('separates a zero row from a contradiction, including the augmented pivot', () => {
    const all = solve([0, 0, 0], [0, 0, 0]);
    expect(all.kind).toBe('infinite');
    expect(all.rank).toBe(0);
    expect(strings(all.directions)).toEqual([
      ['1', '0'],
      ['0', '1'],
    ]);
    const none = solve([0, 0, 3], [0, 0, 1]);
    expect(none.kind).toBe('inconsistent');
    expect(none.particular).toBeNull();
    expect(none.augmentedRank).toBe(1);
    expect(strings(none.rref)).toEqual([
      ['0', '0', '1'],
      ['0', '0', '0'],
    ]);
  });
  it('detects a contradiction even when every pair intersects', () => {
    const r = solve([1, 0, 1], [0, 1, 1], [1, 1, 3]);
    expect(r.rank).toBe(2);
    expect(r.augmentedRank).toBe(3);
    expect(r.kind).toBe('inconsistent');
  });
  it('builds a full affine basis with leading and trailing free variables', () => {
    const r = solve([0, 2, 3, 5]);
    expect(r.freeVariables).toEqual([0, 2]);
    expect(r.pivotVariables).toEqual([1]);
    expect(r.particular?.map(String)).toEqual(['0', '5/2', '0']);
    expect(strings(r.directions)).toEqual([
      ['1', '0', '0'],
      ['0', '-3/2', '1'],
    ]);
  });
  it('keeps a tiny nonzero pivot and dependent fractional rows distinct', () => {
    const solveText = (s: string) => reduceSystem(pasteSystem(s, 2)!.map((r) => r.values!));
    expect(
      solveText('x+y=2;x+1.00000000000000000001y=2.00000000000000000001').particular?.map(String),
    ).toEqual(['1', '1']);
    expect(solveText('x/3+y/7=1;7x+3y=21').kind).toBe('infinite');
    expect(solveText('1e-100x=1e-100;1e-80y=2e-80').particular?.map(String)).toEqual(['1', '2']);
  });
  for (const n of [2, 3] as const)
    presets.forEach(({ name }, i) => {
      it(n + 'D ' + name + ' preserves the exact solution set at every step', () => {
        const matrix = initialSystem(n, i).rows.map((row) => row.values!);
        const r = reduceSystem(matrix);
        expect(r.kind).toBe(
          [
            'unique',
            'inconsistent',
            'infinite',
            'infinite',
            'inconsistent',
            n === 2 ? 'unique' : 'infinite',
          ][i],
        );
        expect(r.rank + r.freeVariables.length).toBe(n);
        r.steps.forEach((step, k) => {
          if (step.operation)
            expect(applyOperation(r.steps[k - 1].matrix, step.operation)).toEqual(step.matrix);
          expect(reduceSystem(step.matrix).rref).toEqual(r.rref);
          const geometry = systemGeometry(r, k)!;
          expect(geometry).toBeTruthy();
          if (r.particular) {
            for (const row of step.matrix) {
              const apply = (v: readonly Rational[]) =>
                v.reduce((s, x, j) => s.add(x.mul(row[j])), ZERO);
              expect(apply(r.particular)).toEqual(row[n]);
              for (const direction of r.directions) expect(apply(direction)).toEqual(ZERO);
            }
          }
          for (const surface of geometry.surfaces) {
            const rows = surface.solution
              ? step.matrix
              : [step.matrix[Number(surface.label.slice(1)) - 1]];
            for (const point of surface.points)
              for (const row of rows) {
                expect(point.reduce((s, x, j) => s + x * row[j].toNumber(), 0)).toBeCloseTo(
                  row[n].toNumber(),
                  9,
                );
              }
          }
        });
      });
    });
  it('exhaustively checks 729 small augmented matrices against independent minors', () => {
    for (let k = 0; k < 729; k++) {
      const [a, b, c, d, e, f] = Array.from(
        { length: 6 },
        (_, i) => (Math.floor(k / 3 ** i) % 3) - 1,
      );
      const r = solve([a, b, c], [d, e, f]);
      const rank = a * e !== b * d ? 2 : a || b || d || e ? 1 : 0;
      const aug = rank === 2 || a * f !== c * d || b * f !== c * e ? 2 : rank || c || f ? 1 : 0;
      expect([r.rank, r.augmentedRank]).toEqual([rank, aug]);
      expect(r.kind).toBe(aug > rank ? 'inconsistent' : rank === 2 ? 'unique' : 'infinite');
    }
  });
});
