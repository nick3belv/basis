import { fromEquation, type Dimension } from './input';
export const presets = [
  {
    name: 'Unique solution',
    2: ['x + y = 3', '2x − y = 3'],
    3: ['x + y + z = 3', 'x − y + z = 1', '2x + y − z = 2'],
  },
  { name: 'Parallel', 2: ['x + y = 2', '2x + 2y = −2'], 3: ['x + z = 2', 'x + z = −1', 'y = 1'] },
  {
    name: 'Coincident',
    2: ['x − 2y = 1', '2x − 4y = 2'],
    3: ['x + y + z = 2', '2x + 2y + 2z = 4', '−x − y − z = −2'],
  },
  {
    name: 'Infinitely many',
    2: ['2x + y = 3', '0 = 0'],
    3: ['x + z = 2', 'y − z = 1', 'x + y = 3'],
  },
  {
    name: 'Inconsistent',
    2: ['x = 1', 'y = 1', 'x + y = 3'],
    3: ['x + y = 1', 'y + z = 2', 'x + 2y + z = 4'],
  },
  {
    name: 'Homogeneous',
    2: ['x + 2y = 0', '2x − y = 0'],
    3: ['x + y + z = 0', 'x − y = 0', '2x + 2y + 2z = 0'],
  },
] as const;
export function initialSystem(n: Dimension, index = 0) {
  return { rows: presets[index][n].map((s) => fromEquation(s, n)), step: 0, preset: index };
}
export type SystemState = ReturnType<typeof initialSystem>;
