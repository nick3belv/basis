import { basisImages, determinant } from '../math/linear2d';
import type { Mat2, Vec2 } from '../math/linear2d';

export type Bounds = { left: number; right: number; bottom: number; top: number };
export type Viewport2D = { origin: Vec2; pixelsPerUnit: number; width: number; height: number };
export type Segment = readonly [Vec2, Vec2];

export function worldToScreen([x, y]: Vec2, view: Viewport2D): Vec2 {
  return [view.origin[0] + x * view.pixelsPerUnit, view.origin[1] - y * view.pixelsPerUnit];
}
export function screenToWorld([x, y]: Vec2, view: Viewport2D): Vec2 {
  return [(x - view.origin[0]) / view.pixelsPerUnit, (view.origin[1] - y) / view.pixelsPerUnit];
}
export function visibleBounds(view: Viewport2D): Bounds {
  const [left, top] = screenToWorld([0, 0], view);
  const [right, bottom] = screenToWorld([view.width, view.height], view);
  return { left, right, bottom, top };
}

/** Clip an infinite line p + t·d to a rectangle. Zero directions are points,
 * not invented line segments. No division by a singular matrix is required.
 */
export function clipLine(point: Vec2, direction: Vec2, bounds: Bounds): Segment | null {
  if (direction[0] === 0 && direction[1] === 0) return null;
  let lo = -Infinity,
    hi = Infinity;
  for (const [axis, min, max] of [
    [0, bounds.left, bounds.right],
    [1, bounds.bottom, bounds.top],
  ] as const) {
    if (direction[axis] === 0) {
      if (point[axis] < min || point[axis] > max) return null;
      continue;
    }
    const a = (min - point[axis]) / direction[axis],
      b = (max - point[axis]) / direction[axis];
    lo = Math.max(lo, Math.min(a, b));
    hi = Math.min(hi, Math.max(a, b));
    if (lo > hi) return null;
  }
  return [
    [point[0] + lo * direction[0], point[1] + lo * direction[1]],
    [point[0] + hi * direction[0], point[1] + hi * direction[1]],
  ];
}

/** Sample an infinite unit lattice without allowing dense grids to overwhelm
 * the picture. Every rendered line is an exact image of an integer grid line.
 * The returned stride is disclosed in the view whenever lines are omitted.
 */
export function gridLines(
  matrix: Mat2,
  bounds: Bounds,
  det = determinant(matrix),
): { segments: Segment[]; stride: number } {
  const [u, v] = basisImages(matrix);
  if (det === 0) {
    const direction = Math.hypot(...u) >= Math.hypot(...v) ? u : v;
    const line = clipLine([0, 0], direction, bounds);
    return { segments: line ? [line] : [], stride: 1 };
  }
  const corners: Vec2[] = [
    [bounds.left, bounds.bottom],
    [bounds.left, bounds.top],
    [bounds.right, bounds.bottom],
    [bounds.right, bounds.top],
  ];
  const source = corners.map(
    ([x, y]) => [(v[1] * x - v[0] * y) / det, (-u[1] * x + u[0] * y) / det] as Vec2,
  );
  const minX = Math.min(...source.map((p) => p[0])),
    maxX = Math.max(...source.map((p) => p[0]));
  const minY = Math.min(...source.map((p) => p[1])),
    maxY = Math.max(...source.map((p) => p[1]));
  // Prevent unreliable huge indices near the numerical limit. The basis and
  // unit square still render exactly; suppress the grid rather than invent it.
  if (
    ![minX, maxX, minY, maxY].every(Number.isFinite) ||
    Math.max(Math.abs(minX), Math.abs(maxX), Math.abs(minY), Math.abs(maxY)) > 1e12
  )
    return { segments: [], stride: Infinity };
  const stride = Math.max(1, Math.ceil(Math.max(maxX - minX, maxY - minY) / 70));
  const segments: Segment[] = [];
  for (const [min, max, offset, direction] of [
    [minX, maxX, u, v],
    [minY, maxY, v, u],
  ] as const) {
    const first = Math.ceil(min / stride),
      last = Math.floor(max / stride);
    for (let i = first; i <= last; i++) {
      const index = i * stride;
      const line = clipLine([offset[0] * index, offset[1] * index], direction, bounds);
      if (line) segments.push(line);
    }
  }
  return { segments, stride };
}

export function constrainCoordinate(value: number): number {
  return Math.max(-10, Math.min(10, value));
}
export function dragCoordinates(value: Vec2, snap: boolean): Vec2 {
  return value.map((n) =>
    constrainCoordinate(snap ? Math.round(n * 10) / 10 : n),
  ) as unknown as Vec2;
}
export function nudgeVector(vector: Vec2, key: string, shift = false): Vec2 {
  const step = shift ? 0.5 : 0.1;
  const delta: Record<string, Vec2> = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, step],
    ArrowDown: [0, -step],
  };
  const d = delta[key];
  return d
    ? [constrainCoordinate(vector[0] + d[0]), constrainCoordinate(vector[1] + d[1])]
    : vector;
}

/** Separate hit targets when columns coincide. Leaders retain the true point. */
export function handleOffsets(first: Vec2, second: Vec2): readonly [Vec2, Vec2] {
  return Math.hypot(first[0] - second[0], first[1] - second[1]) < 30
    ? [
        [-18, 18],
        [18, -18],
      ]
    : [
        [0, 0],
        [0, 0],
      ];
}
