import { ONE, ZERO, type Row } from './rational';
import { reduceSystem } from './systems';
import { unit } from './vectors';

export function exactImage(matrix: readonly Row[], v: Row): Row {
  if (!v.length || !matrix.length || matrix.some((row) => row.length !== v.length))
    throw new RangeError('Incompatible dimensions');
  return matrix.map((row) => row.reduce((sum, x, i) => sum.add(x.mul(v[i])), ZERO));
}

/** Row reduction preserves the kernel. Pivot indices select independent
 * columns of the ORIGINAL map, since row operations can change its image. */
export function subspaces(matrix: readonly Row[]) {
  const n = matrix.length;
  if ((n !== 2 && n !== 3) || matrix.some((r) => r.length !== n))
    throw new RangeError('Expected a square 2D or 3D map');
  const { rank, pivotVariables, directions, steps } = reduceSystem(
    matrix.map((row) => [...row, ZERO]),
  );
  const columnBasis = pivotVariables.map((j) => matrix.map((row) => row[j]));
  // A full-rank square matrix reduces to I. Undo the determinant factors
  // of row scalings and swaps. Adding a multiple of a row has factor one.
  let det = rank === n ? ONE : ZERO;
  if (rank === n)
    for (const { operation: op } of steps) {
      if (op?.type === 'swap') det = det.neg();
      if (op?.type === 'scale') det = det.div(op.factor);
    }
  return {
    rank,
    nullity: directions.length,
    columnBasis,
    nullBasis: directions,
    pivotColumns: pivotVariables,
    det,
    matrix,
  };
}

// Divide before converting to floating point. Even very unequal coordinates
// yield a bounded, nonzero direction suitable for the camera.
export function unitDirection(row: Row) {
  const max = row.reduce((a, x) => {
    const b = x.negative ? x.neg() : x;
    return a.n * b.d >= b.n * a.d ? a : b;
  }, ZERO);
  if (max.isZero) return null;
  return unit(row.map((x) => x.div(max).toNumber()));
}

/** Compute the plane normal before rounding nearly parallel basis vectors. */
export function planeNormal([a, b]: readonly Row[]) {
  const minor = (i: number, j: number) => a[i].mul(b[j]).add(a[j].mul(b[i]).neg());
  return unitDirection([minor(1, 2), minor(2, 0), minor(0, 1)]);
}
