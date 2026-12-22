import { expect, it } from 'vitest';
import { matrixModel, probeVector } from '../features/transformations/model';
import { Rational, ZERO, ONE } from './rational';
import { exactImage, subspaces, planeNormal, unitDirection } from './subspaces';
import { describeMatrix, type Mat2 } from './linear2d';
import { describe3, type Mat3 } from './linear3d';

it('takes pivot columns from A, skipping a zero column and swapping rows', () => {
  const { spaces: s } = matrixModel([
    [0, 0, 3],
    [0, 2, 1],
    [0, 4, 2],
  ]);
  expect(s.pivotColumns).toEqual([1, 2]);
  expect(s.columnBasis.map((v) => v.map(String))).toEqual([
    ['0', '2', '4'],
    ['3', '1', '2'],
  ]);
  expect(s.nullBasis.map((v) => v.map(String))).toEqual([['1', '0', '0']]);
});
it.each([2, 3] as const)(
  'verifies bases, determinant and rank-nullity over small %iD matrices',
  (n) => {
    const base = n === 2 ? 5 : 2;
    for (let code = 0; code < base ** (n * n); code++) {
      const m = Array.from({ length: n }, (_, i) =>
        Array.from(
          { length: n },
          (_, j) => (Math.floor(code / base ** (i * n + j)) % base) - (n === 2 ? 2 : 0),
        ),
      );
      const reference =
        n === 2 ? describeMatrix(m as unknown as Mat2) : describe3(m as unknown as Mat3);
      const s = matrixModel(m).spaces;
      expect(s.rank).toBe(reference.rank);
      expect(s.det.toNumber()).toBe(reference.determinant);
      expect(s.rank + s.nullity).toBe(n);
      expect(s.columnBasis).toHaveLength(s.rank);
      expect(s.nullBasis).toHaveLength(s.nullity);
      const free = m.map((_, i) => i).filter((i) => !s.pivotColumns.includes(i));
      for (const [i, v] of s.nullBasis.entries()) {
        expect(exactImage(s.matrix, v).every((x) => x.isZero)).toBe(true);
        expect(free.map((k) => Number(v[k]))).toEqual(free.map((_, j) => Number(i === j)));
      }
      for (const basis of [s.columnBasis, s.nullBasis]) {
        if (basis.length === 1) expect(unitDirection(basis[0])).not.toBeNull();
        if (basis.length === 2 && n === 3) expect(planeNormal(basis)).not.toBeNull();
      }
    }
  },
);
it('preserves fractional dependence in the target and at the animation endpoint', () => {
  const model = matrixModel(
    [
      [1 / 3, 1],
      [1, 3],
    ],
    [
      ['1/3', null],
      [null, null],
    ],
  );
  const s = model.spaces;
  expect(s.rank).toBe(1);
  expect(model.properties.determinant).toBe(0);
  expect(model.frame(1).properties.rank).toBe(1);
  expect(model.frame(0).properties.rank).toBe(2);
  expect(exactImage(s.matrix, probeVector('⟨1, −⅓⟩', 2)!).map(String)).toEqual(['0', '0']);
  expect(exactImage(s.matrix, probeVector('(½, 0)', 2)!).map(String)).toEqual(['1/6', '1/2']);
});
it('distinguishes dependent decimals, near dependence and tiny invertible maps', () => {
  expect(
    matrixModel([
      [0.1, 0.3],
      [0.3, 0.9],
    ]).spaces.rank,
  ).toBe(1);
  expect(
    matrixModel([
      [0.1, 0.3],
      [0.3, 0.9000000000000001],
    ]).spaces.rank,
  ).toBe(2);
  expect(
    matrixModel([
      [1e-100, 0, 0],
      [0, 1e-100, 0],
      [0, 0, -1e-100],
    ]).properties,
  ).toMatchObject({ rank: 3, singular: false, orientation: 'reversed', determinant: -1e-300 });
  const s = matrixModel([
    [1e-100, 10],
    [0, 0],
  ]).spaces;
  expect(exactImage(s.matrix, s.nullBasis[0]).every((x) => x.isZero)).toBe(true);
  expect(unitDirection(s.nullBasis[0])!.every(Number.isFinite)).toBe(true);
});
it('computes normals before rounding and rejects invalid dimensions', () => {
  const almost = ONE.add(Rational.decimal('1e-50'));
  expect(
    planeNormal([
      [ONE, ONE, ZERO],
      [ONE, almost, ZERO],
    ]),
  ).toEqual([0, 0, 1]);
  expect(() => subspaces([[ONE, ZERO]])).toThrow();
  expect(() => exactImage([[ONE]], [ONE, ONE])).toThrow();
  expect(probeVector('(1,2,3)', 2)).toBeNull();
});
