import { Rational, ZERO, type Row } from './rational';
import { subspaces } from './subspaces';

type IntegerMatrix = bigint[][];
const abs = (x: bigint) => (x < BigInt(0) ? -x : x);
function lcm(a: bigint, b: bigint) {
  let x = a,
    y = b;
  while (y) [x, y] = [y, x % y];
  return (a / x) * b;
}

// Work on B = denominator * A. All polynomial coefficients are integers.
// This keeps multiplicities and the real/complex decision independent of
// display precision and of any absolute tolerance.
function characteristic(b: IntegerMatrix) {
  const n = b.length;
  const t = b.reduce((sum, row, i) => sum + row[i], BigInt(0));
  const minor = (i: number, j: number) => b[i][i] * b[j][j] - b[i][j] * b[j][i];
  if (n === 2) return [t, minor(0, 1)] as const;
  const [[a, h, c], [d, e, f], [g, k, i]] = b;
  return [
    t,
    minor(0, 1) + minor(0, 2) + minor(1, 2),
    a * minor(1, 2) - h * (d * i - f * g) + c * (d * k - e * g),
  ] as const;
}

// Fixed-point components of an eigenvalue of B.
type Root = { re: bigint; im: bigint; scale: bigint; exact: boolean; multiplicity: number };
function root(re: bigint, scale = BigInt(1), exact = true, multiplicity = 1, im = BigInt(0)): Root {
  return { re, im, scale, exact, multiplicity };
}
function sqrtFloor(value: bigint) {
  if (!value) return BigInt(0);
  let x = BigInt(1) << BigInt(Math.ceil(value.toString(2).length / 2));
  for (;;) {
    const next = (x + value / x) / BigInt(2);
    if (next >= x) return x;
    x = next;
  }
}

// Solve x² - tx + s = 0 on a common fixed-point grid.
function quadratic(t: bigint, s: bigint, scale: bigint, exact = true): Root[] {
  const disc = t * t - BigInt(4) * s;
  if (!disc) return [root(t, BigInt(2) * scale, exact, 2)];
  const h = sqrtFloor(abs(disc));
  const rational = exact && h * h === abs(disc);
  return [BigInt(1), -BigInt(1)].map((sign) =>
    disc > BigInt(0)
      ? root(t + sign * h, BigInt(2) * scale, rational)
      : root(t, BigInt(2) * scale, rational, 1, sign * h),
  );
}

function roots(b: IntegerMatrix) {
  const [t, s, d] = characteristic(b);
  const bound = b.reduce((max, row) => {
    const size = row.reduce((sum, x) => sum + abs(x), BigInt(0));
    return size > max ? size : max;
  }, BigInt(1));
  // Extra bits protect the smaller roots when two large terms cancel.
  const scale = BigInt(1) << BigInt(4 * bound.toString(2).length + 96);
  if (d === undefined) return quadratic(t * scale, s * scale * scale, scale);

  // For x³ - tx² + sx - d, u = 3x - t gives u³ - 3pu - q.
  const p = t * t - BigInt(3) * s;
  const q = BigInt(2) * t * t * t - BigInt(9) * t * s + BigInt(27) * d;
  const discriminant = BigInt(4) * p * p * p - q * q;
  if (discriminant === BigInt(0)) {
    if (!p) return [root(t, BigInt(3), true, 3)];
    return [root(t * p + q, BigInt(3) * p), root(BigInt(2) * t * p - q, BigInt(6) * p, true, 2)];
  }
  function factor(x: bigint) {
    return [root(x), ...quadratic((t - x) * scale, (s - x * (t - x)) * scale * scale, scale)];
  }
  function isRoot(x: bigint) {
    return ((x - t) * x + s) * x === d;
  }
  // Diagonal, triangular and singular examples often factor immediately.
  for (const x of [BigInt(0), ...b.map((row, i) => row[i])]) if (isRoot(x)) return factor(x);
  if (!q) return factor(t / BigInt(3));

  // The positive root of z³ - 3pz - |q| is unique and lies on the
  // increasing convex branch. Newton iteration from above finds its floor.
  const P = p * scale * scale,
    Q = abs(q) * scale * scale * scale;
  let z = BigInt(6) * bound * scale;
  for (;;) {
    const next = (BigInt(2) * z * z * z + Q) / (BigInt(3) * (z * z - P));
    if (next >= z) break;
    z = next;
  }
  const x = t * scale + (q < BigInt(0) ? -z : z);
  const unit = BigInt(3) * scale;
  const sum = t * unit - x;
  // Discriminant of the remaining quadratic is disc(cubic)/f'(x)².
  // Use its exact sign even for a nearly coincident conjugate pair.
  const derivative = BigInt(3) * x * x - BigInt(2) * t * x * unit + s * unit * unit;
  const cube = unit * unit * unit;
  const gap = sqrtFloor((abs(discriminant) * cube * cube) / BigInt(27)) / abs(derivative);
  const result = [
    root(x, unit, false),
    ...[BigInt(1), -BigInt(1)].map((sign) =>
      discriminant > BigInt(0)
        ? root(sum + sign * gap, BigInt(2) * unit, false)
        : root(sum, BigInt(2) * unit, false, 1, sign * gap),
    ),
  ];
  // A rational root of a monic integer polynomial is an integer. Verify
  // the candidate before using exact row reduction for its eigenspace.
  for (const r of result) {
    if (r.im) continue;
    const integer =
      (r.re + ((r.re < BigInt(0) ? -BigInt(1) : BigInt(1)) * r.scale) / BigInt(2)) / r.scale;
    if (isRoot(integer)) return factor(integer);
  }
  return result;
}

type Pair = readonly [bigint, bigint];
const norm = ([a, b]: Pair) => a * a + b * b;
const product = ([a, b]: Pair, [c, d]: Pair): Pair => [a * c - b * d, a * d + b * c];
const difference = ([a, b]: Pair, [c, d]: Pair): Pair => [a - c, b - d];

// Simple, non-rational or complex roots: take the largest cofactor vector
// of B - λI. A complex cross product here is bilinear (no conjugation).
function direction(b: IntegerMatrix, r: Root) {
  const rows = b.map((row, i) =>
    row.map(
      (v, j): Pair => [v * r.scale - (i === j ? r.re : BigInt(0)), i === j ? -r.im : BigInt(0)],
    ),
  );
  const candidates = rows.map((a, i): Pair[] => {
    if (b.length === 2) return [a[1], difference([BigInt(0), BigInt(0)], a[0])];
    const c = rows[(i + 1) % 3];
    const minor = (j: number, k: number) => difference(product(a[j], c[k]), product(a[k], c[j]));
    return [minor(1, 2), minor(2, 0), minor(0, 1)];
  });
  const length = (v: Pair[]) => v.reduce((sum, x) => sum + norm(x), BigInt(0));
  const v = candidates.reduce((a, b) => (length(a) >= length(b) ? a : b));
  const pivot = v.reduce((a, b) => (norm(a) >= norm(b) ? a : b));
  const divisor = norm(pivot);
  const ratios = v.map((x) => product(x, [pivot[0], -pivot[1]]));
  return {
    real: ratios.map(([a]) => new Rational(a, divisor)),
    imaginary: ratios.map(([, b]) => new Rational(b, divisor)),
  };
}

function bounded(v: Row) {
  // Keep the same span while avoiding unrepresentable drawing coordinates.
  const largest = v.reduce((a, x) => (abs(x.n) * a.d > abs(a.n) * x.d ? x : a));
  return Math.abs(largest.toNumber()) > 1000 ? v.map((x) => x.div(largest)) : v;
}

export type Eigenpair = {
  real: Rational;
  imaginary: Rational;
  exact: boolean;
  multiplicity: number;
  // Each complex basis vector is real + i · imaginary.
  basis: { real: Row; imaginary: Row }[];
};
export function eigensystem(matrix: readonly Row[]): Eigenpair[] {
  const n = matrix.length;
  if ((n !== 2 && n !== 3) || matrix.some((row) => row.length !== n))
    throw new RangeError('Expected a square 2D or 3D map');
  const denominator = matrix.flat().reduce((a, v) => lcm(a, v.d), BigInt(1));
  const b = matrix.map((row) => row.map((v) => v.n * (denominator / v.d)));
  return roots(b)
    .sort((a, b) => {
      if (Boolean(a.im) !== Boolean(b.im)) return a.im ? 1 : -1;
      const order = b.re * a.scale - a.re * b.scale || b.im * a.scale - a.im * b.scale;
      return order > BigInt(0) ? 1 : order < BigInt(0) ? -1 : 0;
    })
    .map((r) => {
      const real = new Rational(r.re, r.scale * denominator);
      const imaginary = new Rational(r.im, r.scale * denominator);
      const basis =
        r.exact && !r.im
          ? subspaces(
              matrix.map((row, i) => row.map((v, j) => (i === j ? v.add(real.neg()) : v))),
            ).nullBasis.map((v) => ({ real: bounded(v), imaginary: v.map(() => ZERO) }))
          : [direction(b, r)];
      return { real, imaginary, exact: r.exact, multiplicity: r.multiplicity, basis };
    });
}
