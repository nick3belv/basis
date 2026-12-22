import type { Vector } from '../../math/linear';
import type { SystemGeometry } from './geometry';
import { colors } from '../../rendering/diagram';

type Pixel = { x: number; y: number; depth: number };
type Props = {
  system: SystemGeometry;
  project: (point: Vector) => Pixel;
  width: number;
  height: number;
};
export function SystemLayer({ system, project, width, height }: Props) {
  const surfaces = system.surfaces
    .map((surface) => {
      const vertices = surface.points.map(project);
      return {
        ...surface,
        vertices,
        depth: vertices.reduce((sum, p) => sum + p.depth, 0) / vertices.length,
      };
    })
    .sort((a, b) => Number(a.solution) - Number(b.solution) || b.depth - a.depth);
  const point = system.point && project(system.point);
  const used: Pixel[] = point ? [point] : [];
  // Choose visible label positions along the projected edges, independently of the math.
  function anchor(vertices: Pixel[]) {
    const options = vertices.flatMap((p, i) => {
      const q = vertices[(i + 1) % vertices.length];
      return Array.from({ length: 81 }, (_, k) => {
        const t = k / 80;
        return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, depth: p.depth };
      });
    });
    const visible = options.filter(
      (p) => p.x > 30 && p.x < width - 30 && p.y > 30 && p.y < height - 76,
    );
    const score = (p: Pixel) =>
      Math.min(100, ...used.map((q) => Math.hypot(p.x - q.x, p.y - q.y))) +
      Math.hypot(p.x - width / 2, p.y - height / 2) * 0.08;
    const best = visible.sort((a, b) => score(b) - score(a))[0];
    if (best) used.push(best);
    return best;
  }
  return (
    <g className="system-layer" data-testid="system-geometry">
      {system.all && <rect width={width} height={height} fill={colors[3]} fillOpacity=".09" />}
      {surfaces.map((s) => {
        const points = s.vertices.map((v) => v.x + ',' + v.y).join(' ');
        return s.vertices.length === 2 ? (
          <polyline
            key={s.label}
            data-surface={s.label}
            points={points}
            stroke={s.color}
            fill="none"
            strokeWidth={s.solution ? 4 : s.affected ? 3.5 : 2.5}
          />
        ) : (
          <polygon
            key={s.label}
            data-surface={s.label}
            points={points}
            stroke={s.color}
            fill={s.color}
            fillOpacity={s.solution ? 0.23 : s.affected ? 0.22 : 0.13}
            strokeWidth={s.solution ? 3 : s.affected ? 2.2 : 1.5}
            strokeLinejoin="round"
          />
        );
      })}
      {surfaces.map((s) => {
        if (s.solution) return null;
        const pos = anchor(s.vertices);
        return (
          pos && (
            <text key={s.label} x={pos.x} y={pos.y - 8} fill={s.color} textAnchor="middle">
              {s.label}
            </text>
          )
        );
      })}
      {point && (
        <g data-testid="solution-point">
          <circle cx={point.x} cy={point.y} r={11} fill={colors[3]} fillOpacity=".2" />
          <circle
            cx={point.x}
            cy={point.y}
            r={5.5}
            stroke="#101317"
            strokeWidth={2}
            fill={colors[3]}
          />
          <text
            x={point.x + (point.x > width * 0.65 ? -13 : 13)}
            y={point.y - 12}
            fill={colors[3]}
            textAnchor={point.x > width * 0.65 ? 'end' : 'start'}
          >
            Solution
          </text>
        </g>
      )}
    </g>
  );
}
