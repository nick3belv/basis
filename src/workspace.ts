import type { Matrix } from './math/linear';
import { eigensystem } from './math/eigen';
import { reduceSystem } from './math/systems';
import { initialSystem, presets, type SystemState } from './features/systems/examples';
import { fromCells, fromEquation, type Dimension } from './features/systems/input';
import {
  DEFAULT_MATRIX,
  DEFAULT_SPACE,
  PRESETS,
  SPACE_PRESETS,
} from './features/transformations/presets';
import { parseMatrixEntry, parseVector } from './features/transformations/input';
import { matrixModel } from './features/transformations/model';
import { initialVectors, operations, type VectorDraft } from './features/vectors/model';

export const modes = ['Matrices', 'Vectors', 'Systems'] as const;
export type MatrixTarget = {
  matrix: Matrix;
  presetId: string | null;
  notation?: (string | null)[][];
};
export type Explorer = {
  open: boolean;
  column: boolean;
  kernel: boolean;
  // A number selects an exact null-basis vector, even if its entries repeat.
  probes: Record<Dimension, string | number>;
};
export function defaultExplorer(): Explorer {
  return { open: false, column: true, kernel: true, probes: { 2: '(2, 1)', 3: '(2, 1, 1)' } };
}
export type EigenView = { open: boolean; index: number; vector: number; progress: number };
export const initialEigen: EigenView = { open: false, index: 0, vector: 0, progress: 1 };
export type Workspace = {
  eigen: EigenView;
  explorer: Explorer;
  mode: (typeof modes)[number];
  dimension: Dimension;
  targets: Record<Dimension, MatrixTarget>;
  drafts: Record<Dimension, VectorDraft>;
  systems: Record<Dimension, SystemState>;
  progress: number;
  showGrid: boolean;
  showSquare: boolean;
};

export function defaults(): Workspace {
  return {
    dimension: 2,
    mode: 'Matrices',
    explorer: defaultExplorer(),
    eigen: { ...initialEigen },
    targets: {
      2: { matrix: DEFAULT_MATRIX, presetId: null },
      3: { matrix: DEFAULT_SPACE, presetId: null },
    },
    drafts: { 2: initialVectors(2), 3: initialVectors(3) },
    systems: { 2: initialSystem(2), 3: initialSystem(3) },
    progress: 1,
    showGrid: true,
    showSquare: true,
  };
}

// Only inputs go in links. Never deserialize solver results, rendered math or geometry.
const prefix = '#basis=1.';
const limit = 32768;
const dimensions = [2, 3] as const;

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error('Invalid workspace');
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function input(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 1024 && !/[\r\n\0]/.test(value);
}
function readMatrix(data: unknown, n: Dimension): MatrixTarget {
  if (typeof data === 'string') {
    const preset = (n === 2 ? PRESETS : SPACE_PRESETS).find((p) => p.id === data);
    check(preset);
    return { matrix: preset.matrix, presetId: preset.id };
  }
  check(Array.isArray(data) && data.length === n);
  const matrix = data.map((row: unknown) => {
    check(Array.isArray(row) && row.length === n);
    return row.map((cell: unknown) => {
      check(input(cell) || typeof cell === 'number');
      const value = parseMatrixEntry(String(cell));
      check(value !== null);
      return value;
    });
  });
  const notation = data.map((row) => row.map((v: unknown) => (typeof v === 'string' ? v : null)));
  return { matrix, presetId: null, notation };
}
function readVectors(data: unknown, n: Dimension): VectorDraft {
  check(record(data));
  const { u, v, k, operation } = data;
  const op = operations.find((name) => name === operation);
  check(op && input(u) && input(v) && input(k));
  check(parseVector(u, n) && parseVector(v, n) && parseMatrixEntry(k, 1e100) !== null);
  return { u, v, k, operation: op };
}
function readSystem(data: unknown, n: Dimension): SystemState {
  check(record(data));
  const { rows, step } = data;
  let system: SystemState;
  if (typeof rows === 'number') {
    check(Number.isInteger(rows) && rows >= 0 && rows < presets.length);
    system = initialSystem(n, rows);
  } else {
    check(Array.isArray(rows) && rows.length >= 1 && rows.length <= 3);
    system = {
      preset: -1,
      step: 0,
      rows: rows.map((row: unknown) => {
        if (input(row)) return fromEquation(row, n);
        check(Array.isArray(row) && row.length === n + 1 && row.every(input));
        return fromCells(row);
      }),
    };
  }
  check(system.rows.every((r) => r.values));
  const reduction = reduceSystem(system.rows.map((r) => r.values!));
  check(
    typeof step === 'number' &&
      Number.isInteger(step) &&
      step >= 0 &&
      step < reduction.steps.length,
  );
  return { ...system, step };
}

function readExplorer(value: unknown): Explorer {
  check(record(value));
  const { open, column, kernel, probes } = value;
  check(
    typeof open === 'boolean' &&
      typeof column === 'boolean' &&
      typeof kernel === 'boolean' &&
      record(probes),
  );
  const restored = defaultExplorer();
  for (const n of dimensions) {
    const probe = probes[n];
    check(
      (input(probe) && parseVector(probe, n)) ||
        (typeof probe === 'number' && Number.isInteger(probe) && probe >= 0 && probe < n),
    );
    restored.probes[n] = probe;
  }
  return { open, column, kernel, probes: restored.probes };
}

export function restoreWorkspace(hash: string): Workspace {
  const state = defaults();
  if (!hash.startsWith(prefix) || hash.length > limit) return state;
  try {
    const token = hash.slice(prefix.length);
    check(/^[\w-]+$/.test(token));
    const raw = atob(token.replaceAll('-', '+').replaceAll('_', '/'));
    const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
    const data: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    check(record(data));
    const { dimension, mode, progress = 1, grid = true, square = true } = data;
    if (data.explorer !== undefined) state.explorer = readExplorer(data.explorer);
    const selected = modes.find((m) => m === mode);
    check(selected && (dimension === 2 || dimension === 3));
    check(typeof progress === 'number' && progress >= 0 && progress <= 1);
    check(typeof grid === 'boolean' && typeof square === 'boolean');
    for (const n of dimensions) {
      const m = data['m' + n],
        v = data['v' + n],
        s = data['s' + n];
      if (m !== undefined) state.targets[n] = readMatrix(m, n);
      const probe = state.explorer.probes[n];
      if (typeof probe === 'number') {
        const { matrix, notation } = state.targets[n];
        check(probe < matrixModel(matrix, notation).spaces.nullity);
      }
      if (v !== undefined) state.drafts[n] = readVectors(v, n);
      if (s !== undefined) state.systems[n] = readSystem(s, n);
    }
    if (data.eigen !== undefined) {
      const value = data.eigen;
      check(record(value) && !state.explorer.open);
      const { open, index, vector, progress } = value;
      check(
        typeof open === 'boolean' &&
          typeof index === 'number' &&
          Number.isInteger(index) &&
          index >= 0 &&
          index < dimension,
      );
      check(
        typeof vector === 'number' && Number.isInteger(vector) && vector >= 0 && vector < dimension,
      );
      check(typeof progress === 'number' && progress >= 0 && progress <= 1);
      const target = state.targets[dimension];
      const pair = eigensystem(matrixModel(target.matrix, target.notation).spaces.matrix)[index];
      check(pair && vector < pair.basis.length);
      state.eigen = { open, index, vector, progress };
    }
    return { ...state, dimension, mode: selected, progress, showGrid: grid, showSquare: square };
  } catch {
    // Discard the entire snapshot if any field failed validation.
    return defaults();
  }
}

export function shareUrl(href: string, state: Workspace) {
  const { dimension, mode, targets, drafts, systems, progress, showGrid, showSquare } = state;
  const data: Record<string, unknown> = { mode, dimension };
  const explorer = { ...state.explorer, probes: { ...state.explorer.probes } };
  for (const n of dimensions) {
    const probe = explorer.probes[n];
    if (
      typeof probe === 'string' &&
      !parseVector(probe, n) &&
      !(mode === 'Matrices' && explorer.open && n === dimension)
    )
      explorer.probes[n] = defaultExplorer().probes[n];
  }
  if (JSON.stringify(explorer) !== JSON.stringify(defaultExplorer()))
    data.explorer = readExplorer(explorer);
  if (state.eigen.open) data.eigen = state.eigen;
  if (progress !== 1) data.progress = progress;
  if (!showGrid) data.grid = false;
  if (!showSquare) data.square = false;
  for (const n of dimensions) {
    const { matrix, notation, presetId } = targets[n];
    if (matrix !== (n === 2 ? DEFAULT_MATRIX : DEFAULT_SPACE) || notation)
      data['m' + n] =
        presetId ?? matrix.map((row, i) => row.map((value, j) => notation?.[i][j] ?? value));
    const draft = drafts[n],
      initial = initialVectors(n);
    const active = dimension === n && mode === 'Vectors';
    const solo = draft.operation === 'Scalar multiplication';
    // Don't let unfinished edits in hidden fields prevent sharing the visible work.
    const vector = { ...draft };
    if (!active && !parseVector(draft.u, n)) vector.u = initial.u;
    if ((!active || solo) && !parseVector(draft.v, n)) vector.v = initial.v;
    if ((!active || !solo) && parseMatrixEntry(draft.k, 1e100) === null) vector.k = initial.k;
    if (JSON.stringify(vector) !== JSON.stringify(initial)) data['v' + n] = readVectors(vector, n);
    const { rows, step, preset } = systems[n];
    if (!rows.every((r) => r.values)) {
      check(dimension !== n || mode !== 'Systems');
    } else if (preset !== 0 || step !== 0) {
      data['s' + n] = {
        rows: preset >= 0 ? preset : rows.map((r) => (r.source === 'cells' ? r.cells : r.equation)),
        step,
      };
    }
  }
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  check(bytes.length <= limit);
  const token = btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
  const url = new URL(href);
  url.hash = prefix + token;
  check(url.hash.length <= limit);
  return url.href;
}
