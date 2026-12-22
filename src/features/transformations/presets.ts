import type { Mat3 } from '../../math/linear3d';
import type { IconName } from '../../components/Icon';
import type { Mat2 } from '../../math/linear2d';
import { rotation } from '../../math/linear2d';

export type Preset<M = Mat2> = {
  id: IconName;
  name: string;
  detail: string;
  matrix: M;
  explanation: string;
};
export const DEFAULT_MATRIX: Mat2 = [
  [1.5, 0.75],
  [0.5, 1.5],
];
export const PRESETS: readonly Preset[] = [
  {
    id: 'rotation',
    name: 'Rotate',
    detail: '45° counterclockwise',
    matrix: rotation(Math.PI / 4),
    explanation:
      'The final transformation turns every vector 45° counterclockwise. Lengths, angles, and area are preserved at the endpoint.',
  },
  {
    id: 'reflection',
    name: 'Reflect',
    detail: 'Across the x-axis',
    matrix: [
      [1, 0],
      [0, -1],
    ],
    explanation:
      'The y-coordinate changes sign, reflecting the plane across the x-axis. Area stays the same, but orientation reverses.',
  },
  {
    id: 'scale',
    name: 'Scale',
    detail: '2× horizontally · 1.5× vertically',
    matrix: [
      [2, 0],
      [0, 1.5],
    ],
    explanation:
      'Horizontal distances double and vertical distances grow by a factor of 1.5. Together, these scale every area by 3.',
  },
  {
    id: 'shear',
    name: 'Shear',
    detail: 'Horizontal shear of 1',
    matrix: [
      [1, 1],
      [0, 1],
    ],
    explanation:
      'Each point slides horizontally by its y-coordinate. The unit square becomes a parallelogram, with its area unchanged.',
  },
  {
    id: 'singular',
    name: 'Collapse',
    detail: 'Onto the line y = x/2',
    matrix: [
      [1, 2],
      [0.5, 1],
    ],
    explanation:
      'Both basis vectors land on the same line. The entire plane collapses onto y = x/2, so the transformed square has zero area.',
  },
];

export const DEFAULT_SPACE: Mat3 = [
  [1.5, 0.4, 0],
  [0, 1, 0.35],
  [0.25, 0, 1.25],
];
export const SPACE_PRESETS: readonly Preset<Mat3>[] = [
  {
    id: 'rotation',
    name: 'Rotate',
    detail: '90° about z',
    matrix: [
      [0, -1, 0],
      [1, 0, 0],
      [0, 0, 1],
    ],
    explanation:
      'Look down the positive z-axis toward the origin. The final map turns the xy-plane 90° counterclockwise and keeps every height fixed.',
  },
  {
    id: 'reflection',
    name: 'Reflect',
    detail: 'xy-plane',
    matrix: [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, -1],
    ],
    explanation:
      'Every height changes sign. At halfway the cube flattens into the xy-plane, then emerges on the other side with reversed orientation.',
  },
  {
    id: 'scale',
    name: 'Scale',
    detail: '2 × 1 × 1.5',
    matrix: [
      [2, 0, 0],
      [0, 1, 0],
      [0, 0, 1.5],
    ],
    explanation:
      'The x-length doubles and the height grows by a factor of 1.5. Multiplying the three stretch factors gives a volume scale of 3.',
  },
  {
    id: 'shear',
    name: 'Shear',
    detail: 'x + z',
    matrix: [
      [1, 0, 1],
      [0, 1, 0],
      [0, 0, 1],
    ],
    explanation:
      'Each horizontal slice slides along x by its height. The base and height stay fixed, so the volume stays the same.',
  },
  {
    id: 'singular',
    name: 'Collapse',
    detail: 'rank 2',
    matrix: [
      [1, 0, 0.5],
      [0, 1, 0.5],
      [0, 0, 0],
    ],
    explanation:
      'The third column is half the sum of the first two. Only two independent directions survive. The whole cube lands in the xy-plane.',
  },
];
