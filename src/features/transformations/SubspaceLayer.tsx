import { CUBE, cubeFaces as faces } from '../../math/linear3d';
import type { Vector } from '../../math/linear';
import type { Row } from '../../math/rational';
import { planeNormal, unitDirection } from '../../math/subspaces';
import { scale } from '../../math/vectors';
import { patch } from '../systems/geometry';

export type SpaceLayer = {
  basis: readonly Row[] | null;
  color: string;
  range: number;
  name: string;
};
type Props = { space: SpaceLayer; spatial: boolean; xy: (v: Vector) => string };
const origin = [0, 0, 0];

export function SubspaceLayer({ space: { basis, color, range, name }, spatial, xy }: Props) {
  if (!basis) return null;
  const dim = basis.length;
  const points = (v: Vector[]) => v.map(xy).join(' ');
  const shape = () => {
    if (!dim)
      return (
        <circle
          transform={'translate(' + xy(origin) + ')'}
          r={9}
          fillOpacity=".3"
          strokeWidth={2}
        />
      );
    if (dim === 1) {
      const dir = unitDirection(basis[0])!;
      return (
        <polyline
          points={points([scale(dir, -range * 12), scale(dir, range * 12)])}
          strokeWidth={3}
          strokeDasharray="7 4"
        />
      );
    }
    if (!spatial) return <rect width="100%" height="100%" stroke="none" />;
    if (dim === 2)
      return (
        <polygon
          points={points(patch(origin, planeNormal(basis)!, range * 0.8))}
          strokeLinejoin="round"
        />
      );
    // A translucent volume samples the full space around the origin.
    const vertices = CUBE.map((p) => p.map((x) => (2 * x - 1) * range * 0.64));
    return (
      <>
        {faces.map((face, i) => (
          <polygon
            key={i}
            points={points(face.map((k) => vertices[k]))}
            strokeOpacity=".45"
            strokeDasharray="4 4"
            fillOpacity=".07"
          />
        ))}
      </>
    );
  };
  return (
    <g
      data-space={name}
      data-dimension={dim}
      fill={color}
      stroke={color}
      strokeWidth="1.6"
      fillOpacity=".13"
    >
      {shape()}
    </g>
  );
}
