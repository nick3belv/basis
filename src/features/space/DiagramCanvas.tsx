import { useEffect, useRef, useState } from 'react';
import { OrthographicCamera, Vector3, Spherical } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Vector } from '../../math/linear';
import { CUBE, cubeFaces as faces } from '../../math/linear3d';
import { formatNumber } from '../../math/linear2d';
import { Icon } from '../../components/Icon';
import type { Diagram } from '../../rendering/diagram';

import { SubspaceLayer, type SpaceLayer } from '../transformations/SubspaceLayer';
import { SystemLayer } from '../systems/SystemLayer';
import type { SystemGeometry } from '../systems/geometry';
type Props = {
  spectrum?: { x: number; y: number; label: string; selected: boolean }[];
  space?: SpaceLayer;
  system?: SystemGeometry;
  diagram: Diagram;
  spatial: boolean;
  fit?: readonly Vector[];
  cube?: readonly Vector[];
  reference?: boolean;
  grid?: boolean;
  description: string;
};
const axes = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const origin = [0, 0, 0];
const vec = ([x, y, z = 0]: Vector) => new Vector3(x, y, z);
function makeCamera(spatial: boolean, system: boolean) {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
  if (spatial) {
    camera.up.set(0, 0, 1);
    if (system) camera.position.set(7.5, -4.1, 4.5);
    else camera.position.set(5, -7, 4.5);
  } else camera.position.set(0, 0, 10);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return camera;
}
function useCamera(spatial: boolean, system: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [camera] = useState(() => makeCamera(spatial, system));
  const [size, resize] = useState({ width: 720, height: 500 });
  const [, refresh] = useState(0);
  const update = () => {
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    refresh((i) => i + 1);
  };
  const controls = useRef<OrbitControls | null>(null);
  useEffect(() => {
    const el = ref.current!;
    const observer = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = el;
      if (width && height) resize({ width, height });
    });
    observer.observe(el);
    const orbit = new OrbitControls(camera, el);
    controls.current = orbit;
    orbit.enablePan = false;
    orbit.enableRotate = spatial;
    orbit.minZoom = 0.25;
    orbit.maxZoom = 8;
    const redraw = () => refresh((i) => i + 1);
    orbit.addEventListener('change', redraw);
    return () => {
      observer.disconnect();
      orbit.removeEventListener('change', redraw);
      orbit.dispose();
      controls.current = null;
    };
  }, [camera, spatial]);
  function zoom(factor: number) {
    camera.zoom = Math.max(0.25, Math.min(8, camera.zoom * factor));
    update();
  }
  function rotate(key: string) {
    const s = new Spherical().setFromVector3(
      new Vector3(camera.position.x, camera.position.z, -camera.position.y),
    );
    s.theta += key === 'ArrowLeft' ? -0.15 : key === 'ArrowRight' ? 0.15 : 0;
    s.phi += key === 'ArrowUp' ? -0.15 : key === 'ArrowDown' ? 0.15 : 0;
    const p = new Vector3().setFromSpherical(s.makeSafe());
    camera.position.set(p.x, -p.z, p.y);
    controls.current?.update();
    update();
  }
  return {
    ref,
    camera,
    ...size,
    zoom,
    rotate,
    reset: () => {
      controls.current?.reset();
      update();
    },
  };
}

/** Three.js handles 3D camera projection and orbit gestures. SVG is the final
 * drawing surface so labels stay crisp and the scene works without a GPU. */
export function DiagramCanvas(props: Props) {
  return <Scene key={String(props.spatial)} {...props} />;
}
function Scene({
  diagram,
  spectrum,
  spatial,
  fit,
  cube,
  reference,
  grid = true,
  description,
  system,
  space,
}: Props) {
  const { ref, camera, width, height, zoom, rotate, reset } = useCamera(spatial, Boolean(system));
  const points = fit ?? [
    origin,
    ...diagram.arrows.flatMap((a) => [a.from, a.to]),
    ...diagram.guides.flat(),
    ...(diagram.face ?? []),
    ...(diagram.arc ?? []),
  ];
  // Fit the bounding sphere once for the entire animation, independent of orbit.
  const lo = new Vector3(),
    hi = new Vector3();
  for (const p of points) {
    lo.min(vec(p));
    hi.max(vec(p));
  }
  const center = space
    ? vec(origin)
    : system
      ? vec(system.focus)
      : lo.clone().add(hi).multiplyScalar(0.5);
  const radius = space
    ? space.range * 1.16
    : system
      ? system.range * (spatial ? 1.16 : 1)
      : Math.max(...points.map((p) => vec(p).distanceTo(center))) || 1;
  // Plane patches are bounded by the same sphere throughout elimination.
  // Reserve the controls at the bottom, then fill the shorter available axis.
  const planes = space || (spatial && system);
  const span = Math.max(
    1,
    planes ? Math.min(width - 36, height - 64) / 2 : Math.min(width - 72, height - 106) * 0.47,
  );
  camera.left = -width / (2 * span);
  camera.right = -camera.left;
  camera.top = height / (2 * span);
  camera.bottom = -camera.top;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const project = (p: Vector) => {
    const q = vec(p).sub(center).divideScalar(radius).project(camera);
    return {
      x: ((q.x + 1) * width) / 2,
      y: ((1 - q.y) * height) / 2 - (planes ? 21 : 12),
      depth: q.z,
    };
  };
  const xy = (p: Vector) => {
    const { x, y } = project(p);
    return x + ',' + y;
  };
  const line = (a: Vector, b: Vector, key: number | string) => {
    const p = project(a),
      q = project(b);
    return <line key={key} x1={p.x} y1={p.y} x2={q.x} y2={q.y} />;
  };
  const pixels = (span * camera.zoom) / radius;
  const raw = 44 / pixels;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 5, 10].find((s) => s * power >= raw) ?? 10) * power;
  const count = Math.min(60, Math.ceil((width + height) / pixels / step + radius / step));
  const extent = count * step;
  const indices = Array.from({ length: 2 * count + 1 }, (_, i) => i - count).filter(Boolean);
  function solid(vertices: readonly Vector[], original: boolean) {
    const polygons = faces
      .map((f) => f.map((i) => project(vertices[i])))
      .sort((a, b) => b.reduce((s, p) => s + p.depth, 0) - a.reduce((s, p) => s + p.depth, 0));
    return (
      <g
        data-testid={original ? 'reference-cube' : 'transformed-cube'}
        strokeLinejoin="round"
        strokeDasharray={original ? '5 5' : undefined}
        stroke={original ? '#aebbc9' : '#edc17e'}
        strokeOpacity={original ? 0.48 : 0.72}
        strokeWidth={original ? 1 : 1.35}
        fill={original ? '#acbfd6' : '#edc17e'}
        fillOpacity={original ? 0.026 : 0.105}
      >
        {polygons.map((face, i) => (
          <polygon key={i} points={face.map((p) => p.x + ',' + p.y).join(' ')} />
        ))}
      </g>
    );
  }
  const base = project(origin);
  const labels: { x: number; y: number }[] = [];
  return (
    <div className="canvas-wrap">
      <div
        ref={ref}
        className="coordinate-plane spatial-plane"
        data-testid="diagram"
        data-zoom={camera.zoom}
        tabIndex={0}
        role="group"
        aria-label={
          spatial
            ? '3D view. Drag or use arrow keys to orbit.'
            : space
              ? '2D ' + space.name + ' view'
              : system
                ? '2D system of equations'
                : '2D vector view'
        }
        onKeyDown={(e) => {
          if (spatial && e.key.startsWith('Arrow')) {
            e.preventDefault();
            rotate(e.key);
          }
          if (e.key === '+' || e.key === '=') zoom(1.25);
          if (e.key === '-') zoom(0.8);
          if (e.key === 'Home') reset();
        }}
      >
        <svg
          width="100%"
          height="100%"
          role="img"
          aria-label={description}
          viewBox={'0 0 ' + width + ' ' + height}
        >
          {grid && (
            <g data-testid="scene-grid" stroke="#252b32" strokeWidth=".9">
              {indices.map((i) => (
                <g key={i}>
                  {line([i * step, -extent], [i * step, extent], 0)}
                  {line([-extent, i * step], [extent, i * step], 1)}
                </g>
              ))}
            </g>
          )}
          {axes.slice(0, spatial ? 3 : 2).map((axis, i) => {
            const endpoint = project(axis.map((n) => n * extent)),
              dx = endpoint.x - base.x,
              dy = endpoint.y - base.y;
            const t = Math.min(
              dx ? ((dx > 0 ? width - (spectrum ? 34 : 19) : 19) - base.x) / dx : Infinity,
              dy ? ((dy > 0 ? height - 66 : 22) - base.y) / dy : Infinity,
              1,
            );
            return (
              <g key={i} fill="#afbac6" fontSize={13}>
                <g stroke="#66717f" strokeWidth="1.1">
                  {line(
                    axis.map((n) => -n * extent),
                    axis.map((n) => n * extent),
                    i,
                  )}
                </g>
                {t > 0 && (
                  <text
                    x={base.x + dx * t + 4}
                    y={base.y + dy * t - 4}
                    fontFamily="Georgia"
                    fontStyle="italic"
                    fontSize={17}
                  >
                    {spectrum ? (i === 0 ? 'Re' : 'Im') : 'xyz'[i]}
                  </text>
                )}
                {grid &&
                  indices
                    .filter((n) => !spatial || Math.abs(n) === 1)
                    .map((n) => {
                      const p = project(axis.map((a) => a * n * step));
                      return (
                        <g key={n} opacity={0.75}>
                          <circle cx={p.x} cy={p.y} r={1.6} />
                          {(!spatial || n === -1) && (
                            <text
                              x={p.x + (i === 0 ? 0 : -9)}
                              y={p.y + (i === 0 ? 18 : 4)}
                              textAnchor={i === 0 ? 'middle' : 'end'}
                            >
                              {formatNumber(n * step)}
                            </text>
                          )}
                        </g>
                      );
                    })}
              </g>
            );
          })}
          {space && <SubspaceLayer space={space} spatial={spatial} xy={xy} />}
          {reference && solid(CUBE, true)}
          {cube && solid(cube, false)}
          {diagram.face && (
            <polygon
              points={diagram.face.map(xy).join(' ')}
              fill="#edc17e"
              fillOpacity=".12"
              stroke="#edc17e"
              strokeDasharray="5 5"
            />
          )}
          {diagram.guides.map((g, i) => (
            <polyline
              key={i}
              points={g.map(xy).join(' ')}
              fill="none"
              stroke="#a8b5c3"
              strokeWidth="1.5"
              strokeDasharray={i === 2 ? undefined : '5 5'}
            />
          ))}
          {diagram.arc && (
            <polyline
              points={diagram.arc.map(xy).join(' ')}
              fill="none"
              stroke="#edc17e"
              strokeWidth="2.5"
            />
          )}
          {diagram.arrows.map(({ from, to, color, label }, i) => {
            const p = project(from),
              q = project(to),
              dx = q.x - p.x,
              dy = q.y - p.y;
            const length = Math.hypot(dx, dy),
              head = Math.min(14, length * 0.46);
            const eigen = space?.name === 'Eigenspace';
            // Label collinear input and output arrows on opposite sides.
            const side = i === 0 ? -1 : 1;
            const offsetX = eigen && length > 1 ? (-side * dy * 22) / length : dx >= 0 ? 14 : -14;
            const offsetY = eigen && length > 1 ? (side * dx * 22) / length + 5 : dy > 0 ? 16 : -9;
            const x = Math.min(width - 14, Math.max(14, q.x + offsetX));
            const anchor = offsetX >= 0 ? 'start' : 'end';
            let y = q.y + offsetY;
            while (labels.some((l) => Math.abs(x - l.x) < 58 && Math.abs(y - l.y) < 23)) y += 24;
            if (eigen) y = Math.max(18, Math.min(height - 14, y));
            labels.push({ x, y });
            return (
              <g key={i} fill={color} className="scene-vector">
                <g
                  transform={
                    'translate(' +
                    p.x +
                    ' ' +
                    p.y +
                    ') rotate(' +
                    (Math.atan2(dy, dx) * 180) / Math.PI +
                    ')'
                  }
                >
                  {length < 2 ? (
                    <circle r={space ? 7 : 4} />
                  ) : (
                    <>
                      <line
                        x2={length - head * 0.8}
                        stroke={color}
                        strokeWidth={
                          eigen && i === 0 && diagram.arrows.length === 2
                            ? 6
                            : !cube && i === diagram.arrows.length - 1 && color === '#edc17e'
                              ? 2.8
                              : 4
                        }
                        strokeLinecap="round"
                      />
                      <path
                        d={
                          'M' +
                          length +
                          ',0 l-' +
                          head +
                          ',' +
                          head * 0.44 +
                          ' v-' +
                          head * 0.88 +
                          ' Z'
                        }
                      />
                    </>
                  )}
                </g>
                <text x={x} y={y} textAnchor={x < 80 ? 'start' : x > width - 80 ? 'end' : anchor}>
                  {label}
                </text>
              </g>
            );
          })}
          <circle cx={base.x} cy={base.y} r="3" fill="#e9edf2" />
          {spectrum?.map(({ x, y, label, selected }) => {
            const point = project([x, y]);
            const color = selected ? '#edc17e' : '#75d8ca';
            return (
              <g key={label} fill={color} className="scene-vector">
                <polyline
                  points={[
                    [x, 0],
                    [x, y],
                    [0, y],
                  ]
                    .map(xy)
                    .join(' ')}
                  fill="none"
                  stroke={color}
                  opacity=".55"
                  strokeDasharray="4 4"
                />
                {selected && <circle cx={point.x} cy={point.y} r={12} opacity=".22" />}
                <circle cx={point.x} cy={point.y} r={selected ? 6 : 4} />
                <text
                  x={point.x + (point.x > width - 46 ? -36 : 14)}
                  y={point.y + (y < 0 ? 16 : -5)}
                >
                  {label}
                </text>
              </g>
            );
          })}
          {system && (
            <SystemLayer system={system} project={project} width={width} height={height} />
          )}
        </svg>
      </div>
      <div className="canvas-bottomline">
        <span>{spatial ? 'Drag to orbit · Pinch to zoom' : 'Scroll or pinch to zoom'}</span>
        <div className="view-controls">
          <button aria-label="Zoom out" disabled={camera.zoom <= 0.25} onClick={() => zoom(0.8)}>
            <Icon name="minus" />
          </button>
          <button aria-label="Reset camera" title="Reset camera" onClick={reset}>
            <Icon name="center" />
          </button>
          <button aria-label="Zoom in" disabled={camera.zoom >= 8} onClick={() => zoom(1.25)}>
            <Icon name="plus" />
          </button>
        </div>
      </div>
    </div>
  );
}
