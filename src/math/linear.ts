/** Dimension-independent linear maps. Rows are output coordinates; columns are
 * input coordinates. A future projection Rⁿ → R² is a rectangular matrix here.
 * No renderer, camera, or React types cross this boundary.
 */
export type Vector = readonly number[];
export type Matrix = readonly Vector[];

export function shape(matrix: Matrix): readonly [rows: number, columns: number] {
  const columns = matrix[0]?.length ?? 0;
  if (!matrix.length || !columns || matrix.some((row) => row.length !== columns)) {
    throw new RangeError('A matrix must be nonempty and rectangular');
  }
  if (matrix.some((row) => row.some((value) => !Number.isFinite(value)))) {
    throw new RangeError('Matrix entries must be finite');
  }
  return [matrix.length, columns];
}

export function applyLinearMap(matrix: Matrix, vector: Vector): Vector {
  const [, columns] = shape(matrix);
  if (vector.length !== columns || vector.some((value) => !Number.isFinite(value))) {
    throw new RangeError('A finite input vector must match the matrix column count');
  }
  return matrix.map((row) => row.reduce((sum, value, j) => sum + value * vector[j], 0));
}

/** Composition left ∘ right: the right-hand map acts first. */
export function composeLinearMaps(left: Matrix, right: Matrix): Matrix {
  const [, inner] = shape(left);
  const [rows, columns] = shape(right);
  if (inner !== rows) throw new RangeError('Incompatible map dimensions');
  return left.map((row) =>
    Array.from({ length: columns }, (_, j) =>
      row.reduce((sum, value, k) => sum + value * right[k][j], 0),
    ),
  );
}

export function identity(dimension: number): Matrix {
  if (!Number.isSafeInteger(dimension) || dimension < 1)
    throw new RangeError('Dimension must be a positive integer');
  return Array.from({ length: dimension }, (_, i) =>
    Array.from({ length: dimension }, (_, j) => Number(i === j)),
  );
}

export function clampProgress(value: number): number {
  if (!Number.isFinite(value)) throw new RangeError('Progress must be finite');
  return Math.max(0, Math.min(1, value));
}

export function interpolateLinearMaps(from: Matrix, to: Matrix, progress: number): Matrix {
  const a = shape(from),
    b = shape(to);
  if (a[0] !== b[0] || a[1] !== b[1])
    throw new RangeError('Interpolation requires equal dimensions');
  const t = clampProgress(progress);
  if (t === 0) return from;
  if (t === 1) return to;
  return from.map((row, i) => row.map((value, j) => (1 - t) * value + t * to[i][j]));
}
