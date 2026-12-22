import { ONE, ZERO } from './rational';
import type { Augmented, Rational, Row } from './rational';

export type Operation =
  | { type: 'swap'; row: number; other: number }
  | { type: 'scale'; row: number; factor: Rational }
  | { type: 'add'; row: number; other: number; factor: Rational };
export type ReductionStep = {
  matrix: Augmented;
  operation: Operation | null;
  pivots: readonly number[];
};

/** A row operation is invertible. Only the target row (or swapped pair) changes. */
export function applyOperation(matrix: Augmented, op: Operation): Augmented {
  const next = matrix.slice();
  if (op.type === 'swap') {
    [next[op.row], next[op.other]] = [next[op.other], next[op.row]];
  } else if (op.type === 'scale') {
    if (op.factor.isZero) throw new RangeError('Row scaling requires a nonzero multiplier');
    next[op.row] = next[op.row].map((x) => x.mul(op.factor));
  } else {
    if (op.row === op.other) throw new RangeError('The source row must be different');
    next[op.row] = next[op.row].map((x, j) => x.add(next[op.other][j].mul(op.factor)));
  }
  return next;
}

export function reduceSystem(input: Augmented) {
  const n = (input[0]?.length ?? 0) - 1;
  if (n < 1 || input.some((r) => r.length !== n + 1))
    throw new RangeError('Expected a rectangular augmented matrix');
  let matrix = input;
  const pivots: number[] = [];
  const steps: ReductionStep[] = [{ matrix, operation: null, pivots: [] }];
  function record(op: Operation) {
    matrix = applyOperation(matrix, op);
    steps.push({ matrix, operation: op, pivots: [...pivots] });
  }
  function eliminate(row: number, other: number, col: number) {
    const factor = matrix[row][col].neg();
    if (!factor.isZero) record({ type: 'add', row, other, factor });
  }
  // Include the augmented column. A pivot there represents 0 = 1.
  for (let col = 0; col <= n && pivots.length < input.length; col++) {
    const row = pivots.length;
    const source = matrix.findIndex((r, i) => i >= row && !r[col].isZero);
    if (source < 0) continue;
    pivots.push(col);
    if (source !== row) record({ type: 'swap', row, other: source });
    else steps[steps.length - 1].pivots = [...pivots];
    const pivot = matrix[row][col];
    if (!pivot.isOne) record({ type: 'scale', row, factor: ONE.div(pivot) });
    for (let i = row + 1; i < input.length; i++) eliminate(i, row, col);
  }
  const refIndex = steps.length - 1;
  for (let row = pivots.length - 1; row >= 0; row--) {
    for (let i = 0; i < row; i++) eliminate(i, row, pivots[row]);
  }
  const variables = Array.from({ length: n }, (_, i) => i);
  const pivotVariables = pivots.filter((c) => c < n);
  const freeVariables = variables.filter((c) => !pivots.includes(c));
  const inconsistent = pivots.includes(n);
  // In RREF each pivot variable equals its constant minus the free terms.
  const particular: Row | null = inconsistent
    ? null
    : variables.map((c) => {
        const row = pivotVariables.indexOf(c);
        return row < 0 ? ZERO : matrix[row][n];
      });
  const directions: Row[] = inconsistent
    ? []
    : freeVariables.map((free) =>
        variables.map((c) => {
          const row = pivotVariables.indexOf(c);
          return row < 0 ? (c === free ? ONE : ZERO) : matrix[row][free].neg();
        }),
      );
  return {
    steps,
    refIndex,
    ref: steps[refIndex].matrix,
    rref: matrix,
    rank: pivotVariables.length,
    augmentedRank: pivots.length,
    pivotVariables,
    freeVariables,
    particular,
    directions,
    kind: inconsistent ? 'inconsistent' : freeVariables.length ? 'infinite' : 'unique',
  } as const;
}
export type Reduction = ReturnType<typeof reduceSystem>;
