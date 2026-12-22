import { expect, it } from 'vitest';
import { eigensystem } from './eigen';
import { matrixModel } from '../features/transformations/model';
import { applyLinearMap, identity, type Matrix } from './linear';
import { exactImage } from './subspaces';
import { DEFAULT_SPACE, PRESETS, SPACE_PRESETS } from '../features/transformations/presets';
import { ZERO } from './rational';

function verify(m: Matrix) {
  const { spaces } = matrixModel(m);
  const pairs = eigensystem(spaces.matrix);
  let trace = 0,
    det = 1,
    imag = 0,
    count = 0;
  for (const { real, imaginary, multiplicity, basis, exact } of pairs) {
    const a = real.toNumber(),
      b = imaginary.toNumber();
    trace += a * multiplicity;
    if (!basis.length || basis.length > multiplicity) throw Error('Incorrect eigenspace dimension');
    for (let k = 0; k < multiplicity; k++) {
      [det, imag] = [det * a - imag * b, det * b + imag * a];
      count++;
    }
    for (const v of basis) {
      const x = v.real.map((r) => r.toNumber()),
        y = v.imaginary.map((r) => r.toNumber());
      const len = Math.hypot(...x, ...y);
      const ax = applyLinearMap(m, x),
        ay = applyLinearMap(m, y);
      const residual =
        Math.hypot(
          ...ax.map((z, i) => z - a * x[i] + b * y[i]),
          ...ay.map((z, i) => z - b * x[i] - a * y[i]),
        ) / len;
      if (!(len > 0 && residual < 1e-11))
        throw Error('Invalid eigenvector for ' + JSON.stringify(m) + ' residual ' + residual);
      if (exact) {
        for (const [i, z] of exactImage(spaces.matrix, v.real).entries()) {
          if (!z.add(real.mul(v.real[i]).neg()).add(imaginary.mul(v.imaginary[i])).isZero)
            throw Error('Incorrect exact real component');
        }
        for (const [i, z] of exactImage(spaces.matrix, v.imaginary).entries()) {
          if (!z.add(real.mul(v.imaginary[i]).neg()).add(imaginary.mul(v.real[i]).neg()).isZero)
            throw Error('Incorrect exact imaginary component');
        }
      }
    }
  }
  const t = m.reduce((s, r, i) => s + r[i], 0);
  if (
    count !== m.length ||
    !(
      Math.abs(trace - t) < 1e-10 &&
      Math.abs(det - spaces.det.toNumber()) < 1e-10 &&
      Math.abs(imag) < 1e-10
    )
  )
    throw Error('Incorrect spectrum ' + JSON.stringify(m));
  return pairs;
}

it('verifies Av = λv, trace, determinant and multiplicities across 625 planar and 512 spatial maps', () => {
  for (const n of [2, 3]) {
    const base = n === 2 ? 5 : 2;
    for (let j = 0; j < base ** (n * n); j++)
      verify(
        Array.from({ length: n }, (_, r) =>
          Array.from(
            { length: n },
            (_, c) => (Math.floor(j / base ** (r * n + c)) % base) - (n === 2 ? 2 : 0),
          ),
        ),
      );
  }
});
it('handles all existing presets and nontrivial cubic roots', () => {
  for (const p of [...PRESETS, ...SPACE_PRESETS]) verify(p.matrix);
  verify(DEFAULT_SPACE);
  for (const m of [
    [
      [0, 0, -1],
      [1, 0, 4],
      [0, 1, 0],
    ],
    [
      [0, 0, 1],
      [1, 0, 1],
      [0, 1, 0],
    ],
    [
      [0, 0, 2],
      [1, 0, 0],
      [0, 1, 0],
    ],
    [
      [1, 3, 4],
      [2, -2, 1],
      [5, 4, 0],
    ],
  ])
    verify(m);
});
it('distinguishes a defective repeated root, a plane and a whole space', () => {
  for (const n of [2, 3]) {
    for (const m of [identity(n), identity(n).map((row) => row.map(() => 0))]) {
      const [p] = verify(m);
      expect([p.multiplicity, p.basis.length]).toEqual([n, n]);
    }
  }
  const [j] = verify([
    [2, 1, 0],
    [0, 2, 1],
    [0, 0, 2],
  ]);
  expect([j.multiplicity, j.basis.length]).toEqual([3, 1]);
  const [plane] = verify([
    [2, 0, 1],
    [0, 2, 0],
    [0, 0, -1],
  ]);
  expect([plane.multiplicity, plane.basis.length]).toEqual([2, 2]);
  const [simple, double] = verify([
    [3, 1, 0],
    [0, -2, 1],
    [0, 0, -2],
  ]);
  expect([simple.real.toNumber(), double.real.toNumber(), double.multiplicity]).toEqual([3, -2, 2]);
});
it('retains tiny nonzero roots, close roots, and complex pairs', () => {
  expect(
    verify([
      [1, 0],
      [0, 1.000000000000001],
    ]),
  ).toHaveLength(2);
  expect(
    verify([
      [1, 1],
      [0, 1e-100],
    ])[1].real.toNumber(),
  ).toBe(1e-100);
  expect(
    verify([
      [0, -1e-100],
      [1e-100, 0],
    ])[0].imaginary.toNumber(),
  ).toBe(1e-100);
  expect(
    verify([
      [0, -1, 0],
      [1, 0, 0],
      [0, 0, 1],
    ]).map((p) => [String(p.real), String(p.imaginary)]),
  ).toEqual([
    ['1', '0'],
    ['0', '1'],
    ['0', '-1'],
  ]);
  expect(
    verify([
      [1, -1e-40, 0],
      [1e-40, 1, 0],
      [0, 0, 1],
    ]),
  ).toHaveLength(3);
  expect(() => eigensystem([[ZERO]])).toThrow();
});
it('handles mixed scale, dense and nearly repeated spectra', () => {
  let seed = 54321;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 80; i++)
    verify(
      Array.from({ length: 3 }, () =>
        Array.from({ length: 3 }, () => Math.round(random() * 12) - 6),
      ),
    );
  verify([
    [1, 1, 1],
    [1, 1.000000000000001, 1],
    [1, 1, 1.000000000000002],
  ]);
  verify([
    [1e-80, 1e-80, 0],
    [0, 1e-80, 1e-80],
    [1e-80, 0, 1e-80],
  ]);
});
it('keeps rational roots exact even when the typed matrix contains thirds', () => {
  const m = matrixModel(
    [
      [1 / 3, 1],
      [1, 3],
    ],
    [
      ['1/3', null],
      [null, null],
    ],
  );
  expect(eigensystem(m.spaces.matrix).map((p) => p.real.toString())).toEqual(['10/3', '0']);
});
