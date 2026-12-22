import { it, expect } from 'vitest';
import { add, subtract, dot, scale, magnitude, cross, angle, project, unit } from './vectors';
import {
  asMat3,
  basis3,
  describe3,
  determinant3,
  transformedCube,
  interpolate3,
  IDENTITY3,
  CUBE,
} from './linear3d';
import { matrixModel } from '../features/transformations/model';
import { parseMatrixRows, parseVector } from '../features/transformations/input';
import { SPACE_PRESETS } from '../features/transformations/presets';
it('agrees with the scalar triple product and transformed corners', () => {
  for (let i = 0; i < 512; i++) {
    const m = asMat3(
      Array.from({ length: 3 }, (_, r) =>
        Array.from({ length: 3 }, (_, c) => (i >> (r * 3 + c)) & 1),
      ),
    );
    const [u, v, w] = basis3(m);
    expect(determinant3(m)).toBeCloseTo(dot(cross(u, v), w), 14);
    expect(transformedCube(m)[7]).toEqual(add(add(u, v), w));
  }
  expect(transformedCube(IDENTITY3)).toEqual(CUBE);
  expect(() => asMat3([[1]])).toThrow();
  expect(() => matrixModel([[1, 2]])).toThrow();
});
it('distinguishes all ranks, dependent decimals and small volumes', () => {
  expect(
    describe3([
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]).rank,
  ).toBe(0);
  expect(
    describe3([
      [0.1, 0.3, 0.7],
      [0.3, 0.9, 2.1],
      [0, 0, 0],
    ]),
  ).toMatchObject({ rank: 1, singular: true, invertible: false });
  expect(
    describe3([
      [1, 2, 3],
      [3, 2, 1],
      [4, 4, 4],
    ]),
  ).toMatchObject({ rank: 2, orientation: 'collapsed' });
  expect(
    describe3([
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, -1e-99],
    ]),
  ).toMatchObject({ rank: 3, orientation: 'reversed', nearSingular: true, volumeScale: 1e-99 });
  expect(
    determinant3([
      [1e-100, 0, 0],
      [0, 1e-100, 0],
      [0, 0, 1e-100],
    ]),
  ).toBe(1e-300);
});
it('maps each preset and the singular halfway frame', () => {
  expect(SPACE_PRESETS.map((p) => determinant3(p.matrix))).toEqual([1, -1, 3, 1, 0]);
  const m = SPACE_PRESETS[1].matrix;
  expect(interpolate3(m, 0)).toEqual(IDENTITY3);
  expect(interpolate3(m, 1)).toEqual(m);
  expect(matrixModel(m).frame(0.5).properties).toMatchObject({ rank: 2, volumeScale: 0 });
});
it('reads column, tuple, bracket and matrix input with the same scalars', () => {
  expect(parseVector('⟨−½, √2/2, π⟩', 3)).toEqual([-0.5, Math.SQRT1_2, Math.PI]);
  expect(parseVector('[3 14]', 2)).toEqual([3, 14]);
  expect(parseVector('⎡1⎤\n⎢2⎥\n⎣3⎦', 3)).toEqual([1, 2, 3]);
  for (const s of ['(1,2]', '1, 2, 3', '1, 1/0', '[x,y]']) expect(parseVector(s, 2)).toBeNull();
  expect(parseMatrixRows('[[1,0,0],[0,1,0],[0,0,1]]', 3)).toEqual(IDENTITY3);
  expect(parseMatrixRows('1 2\n3 4', 3)).toBeNull();
});
it('computes arithmetic, lengths, angles and perpendiculars', () => {
  const a = [1, 2, 3],
    b = [4, 5, 6];
  expect(add(a, b)).toEqual([5, 7, 9]);
  expect(subtract(b, a)).toEqual([3, 3, 3]);
  expect(scale([2, -4], -2)).toEqual([-4, 8]);
  expect(dot(a, b)).toBe(32);
  expect(magnitude([3, 4])).toBe(5);
  expect(unit([0, -3])).toEqual([0, -1]);
  expect(cross(a, b)).toEqual([-3, 6, -3]);
  expect(dot(cross(a, b), b)).toBe(0);
  expect(cross([0, 1], [1, 0])).toEqual([0, 0, -1]);
  expect(angle([3, 4], [4, -3])).toBeCloseTo(Math.PI / 2);
  expect(angle(a, scale(a, -1))).toBe(Math.PI);
  expect(angle(a, a)).toBe(0);
  expect(angle([1, 0], [1, 1e-15])).toBeCloseTo(1e-15, 20);
  expect(project([1, 3], [0, -2])).toEqual([0, 3]);
  const foot = project(a, b)!;
  expect(dot(subtract(a, foot), b)).toBeCloseTo(0, 12);
  expect(magnitude(cross(foot, b))).toBeCloseTo(0, 12);
});
it('handles degeneracy and rejects incompatible arguments', () => {
  expect(angle([0, 0], [1, 0])).toBeNull();
  expect(project([3, 4], [0, 0])).toBeNull();
  expect(project([0, 0], [1, 1])).toEqual([0, 0]);
  for (const fn of [add, subtract, angle, dot, cross, project])
    expect(() => fn([1], [1, 0])).toThrow();
  expect(() => cross([2], [3])).toThrow();
  expect(() => scale([1], NaN)).toThrow();
  expect(() => magnitude([])).toThrow();
});

it('preserves tiny projections onto long vectors', () => {
  expect(project([1e-100, 0], [1e-100, 1e100])![1]).toBe(1e-300);
});
