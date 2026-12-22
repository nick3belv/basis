import type { PlaneFrame } from './model';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Icon } from '../../components/Icon';
import { formatNumber, IDENTITY, UNIT_SQUARE, withColumn } from '../../math/linear2d';
import type { Mat2, Vec2 } from '../../math/linear2d';
import {
  dragCoordinates,
  gridLines,
  handleOffsets,
  nudgeVector,
  screenToWorld,
  visibleBounds,
  worldToScreen,
} from '../../rendering/plane2d';
import type { Segment, Viewport2D } from '../../rendering/plane2d';

type Drag = { pointerId: number } & (
  | { kind: 'vector'; column: 0 | 1; offset: Vec2 }
  | { kind: 'pan'; start: Vec2; origin: Vec2 }
);
const MIN_ZOOM = 24,
  MAX_ZOOM = 240,
  DEFAULT_ZOOM = 96;

export const TransformationCanvas = memo(function TransformationCanvas({
  frame,
  target,
  editable,
  grid,
  square,
  onChange,
}: {
  frame: PlaneFrame;
  target: Mat2;
  editable: boolean;
  grid: boolean;
  square: boolean;
  onChange: (matrix: Mat2) => void;
}) {
  const matrix = frame.transform;
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [scale, setScale] = useState(DEFAULT_ZOOM);
  const [size, setSize] = useState<Vec2>([900, 650]);
  const [pan, setPan] = useState<Vec2>([0, 0]);
  const [dragging, setDragging] = useState(false);
  const [width, height] = size;
  const view: Viewport2D = useMemo(
    () => ({
      width,
      height,
      origin: [width * 0.47 + pan[0], height * 0.55 + pan[1]],
      pixelsPerUnit: scale * Math.min(1, width / 580),
    }),
    [width, height, pan, scale],
  );
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0 && entry.contentRect.height > 0)
        setSize([entry.contentRect.width, entry.contentRect.height]);
    });
    observer.observe(containerRef.current!);
    return () => observer.disconnect();
  }, []);
  const bounds = useMemo(() => visibleBounds(view), [view]);
  const reference = useMemo(() => gridLines(IDENTITY, bounds), [bounds]);
  const transformed = useMemo(
    () => gridLines(matrix, bounds, frame.properties.determinant),
    [matrix, bounds, frame.properties.determinant],
  );
  const basis = frame.basis;
  const endpoints = basis.map((v) => worldToScreen(v, view));
  const offsets = handleOffsets(endpoints[0], endpoints[1]);
  const points = (vertices: readonly Vec2[]) =>
    vertices.map((v) => worldToScreen(v, view).join(',')).join(' ');
  const path = (segments: Segment[]) =>
    segments
      .map(([a, b]) => `M${worldToScreen(a, view).join(',')}L${worldToScreen(b, view).join(',')}`)
      .join(' ');
  const cursor = (event: ReactPointerEvent): Vec2 => {
    const svg = svgRef.current!;
    const matrix = svg.getScreenCTM();
    if (!matrix) return [0, 0];
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return [point.x, point.y];
  };
  const finish = (event: ReactPointerEvent) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  };
  const ticks = (min: number, max: number) => {
    const step = Math.max(1, Math.ceil(45 / view.pixelsPerUnit));
    return Array.from(
      { length: Math.max(0, Math.floor(max / step) - Math.ceil(min / step) + 1) },
      (_, i) => (Math.ceil(min / step) + i) * step,
    ).filter((n) => n !== 0);
  };
  return (
    <div ref={containerRef} className={`canvas-wrap ${dragging ? 'is-dragging' : ''}`}>
      <svg
        ref={svgRef}
        role="group"
        className="coordinate-plane"
        viewBox={`0 0 ${width} ${height}`}
        data-testid="plane"
        data-origin-x={view.origin[0]}
        data-origin-y={view.origin[1]}
        data-scale={view.pixelsPerUnit}
        aria-label="Interactive Cartesian plane. Drag a basis vector, or focus a handle and use arrow keys. Drag empty space to pan."
        onPointerDown={(event) => {
          if (event.button !== 0 || (drag.current && drag.current.pointerId !== event.pointerId))
            return;
          if (!drag.current)
            drag.current = {
              kind: 'pan',
              pointerId: event.pointerId,
              start: cursor(event),
              origin: pan,
            };
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragging(true);
        }}
        onPointerMove={(event) => {
          const active = drag.current;
          if (!active || active.pointerId !== event.pointerId) return;
          const [x, y] = cursor(event);
          if (active.kind === 'vector') {
            const world = screenToWorld([x - active.offset[0], y - active.offset[1]], view);
            onChange(withColumn(target, active.column, dragCoordinates(world, event.shiftKey)));
          } else
            setPan([
              active.origin[0] + x - active.start[0],
              active.origin[1] + y - active.start[1],
            ]);
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
        onLostPointerCapture={finish}
      >
        <defs>
          {['cyan', 'purple'].map((color, i) => (
            <marker
              key={color}
              id={`arrow-${color}`}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M0 0 10 5 0 10Z" fill={i === 0 ? '#75d8ca' : '#b7a0ef'} />
            </marker>
          ))}
        </defs>
        <g className="reference-grid" aria-hidden="true">
          <path d={path(reference.segments)} />
        </g>
        {grid && (
          <g className="transformed-grid" aria-hidden="true">
            <path d={path(transformed.segments)} />
          </g>
        )}
        <g className="axes" aria-hidden="true">
          <line x1="0" y1={view.origin[1]} x2={width} y2={view.origin[1]} />
          <line x1={view.origin[0]} y1="0" x2={view.origin[0]} y2={height} />
        </g>
        <g className="tick-labels" aria-hidden="true">
          {ticks(bounds.left, bounds.right).map((n) => (
            <text
              key={`x${n}`}
              x={worldToScreen([n, 0], view)[0]}
              y={view.origin[1] + 23}
              textAnchor="middle"
            >
              {n}
            </text>
          ))}
          {ticks(bounds.bottom, bounds.top).map((n) => (
            <text
              key={`y${n}`}
              x={view.origin[0] - 14}
              y={worldToScreen([0, n], view)[1] + 5}
              textAnchor="end"
            >
              {n}
            </text>
          ))}
          <text x={view.origin[0] - 15} y={view.origin[1] + 23}>
            0
          </text>
          {view.origin[1] > 0 && view.origin[1] < height && (
            <text className="axis-label" x={width - 23} y={view.origin[1] - 14}>
              x
            </text>
          )}
          {view.origin[0] > 0 && view.origin[0] < width && (
            <text className="axis-label" x={view.origin[0] + 14} y="28">
              y
            </text>
          )}
        </g>
        {square && (
          <g aria-hidden="true">
            <polygon className="original-square" points={points(UNIT_SQUARE)} />
            <polygon className="unit-square" points={points(frame.square)} />
          </g>
        )}
        {basis.map((vector, column) => {
          const [x, y] = endpoints[column],
            offset = offsets[column];
          const hx = x + offset[0],
            hy = y + offset[1],
            color = column === 0 ? 'cyan' : 'purple';
          const nonzero = vector[0] !== 0 || vector[1] !== 0;
          return (
            <g key={column} className={`basis-vector ${color}`}>
              <line
                x1={view.origin[0]}
                y1={view.origin[1]}
                x2={x}
                y2={y}
                markerEnd={nonzero ? `url(#arrow-${color})` : undefined}
              />
              {(offset[0] !== 0 || offset[1] !== 0) && (
                <line className="handle-leader" x1={x} y1={y} x2={hx} y2={hy} />
              )}
              <g
                data-testid={`basis-handle-${column}`}
                className={`vector-handle ${editable ? 'editable' : ''}`}
                role="button"
                tabIndex={editable ? 0 : -1}
                aria-disabled={!editable}
                aria-label={`Basis vector ${column + 1}: (${formatNumber(vector[0])}, ${formatNumber(vector[1])}). Arrow keys move by 0.1; Shift moves by 0.5.`}
                onPointerDown={(event) => {
                  if (editable && event.button === 0 && !drag.current)
                    drag.current = {
                      kind: 'vector',
                      column: column as 0 | 1,
                      pointerId: event.pointerId,
                      offset: [cursor(event)[0] - x, cursor(event)[1] - y],
                    };
                }}
                onKeyDown={(event) => {
                  if (!editable || !event.key.startsWith('Arrow')) return;
                  event.preventDefault();
                  onChange(
                    withColumn(
                      target,
                      column as 0 | 1,
                      nudgeVector(vector, event.key, event.shiftKey),
                    ),
                  );
                }}
              >
                <circle className="handle-hit" cx={hx} cy={hy} r="23" />
                <circle className="handle-halo" cx={hx} cy={hy} r="12" />
                <circle className="handle-dot" cx={hx} cy={hy} r="5" />
              </g>
              <text
                className="vector-label"
                x={hx > width - 138 ? hx - 16 : hx + 16}
                textAnchor={hx > width - 138 ? 'end' : 'start'}
                y={hy < 34 ? hy + 29 : hy - 17}
              >
                e{column === 0 ? '₁' : '₂'}′{' '}
                <tspan className="vector-coordinates">
                  ({formatNumber(vector[0], 2)}, {formatNumber(vector[1], 2)})
                </tspan>
              </text>
            </g>
          );
        })}
        <circle cx={view.origin[0]} cy={view.origin[1]} r="3" fill="#c7cbd1" pointerEvents="none" />
      </svg>
      {grid && transformed.stride > 1 && (
        <div className="grid-sampling" role="status">
          {Number.isFinite(transformed.stride)
            ? `Transformed grid: every ${transformed.stride} source units`
            : 'Transformed grid too dense to display reliably'}
        </div>
      )}
      <div className="canvas-bottomline">
        <span>
          {editable
            ? 'Drag a vector. Shift-drag to snap.'
            : 'Scrub to explore. Return to 100% to edit vectors.'}
        </span>
        <div className="view-controls">
          <button
            aria-label="Zoom out"
            title="Zoom out"
            disabled={scale <= MIN_ZOOM}
            onClick={() => setScale((s) => Math.max(MIN_ZOOM, s / 1.25))}
          >
            <Icon name="minus" />
          </button>
          <button
            aria-label="Recenter view"
            title="Recenter view"
            onClick={() => {
              setPan([0, 0]);
              setScale(DEFAULT_ZOOM);
            }}
          >
            <Icon name="center" />
          </button>
          <button
            aria-label="Zoom in"
            title="Zoom in"
            disabled={scale >= MAX_ZOOM}
            onClick={() => setScale((s) => Math.min(MAX_ZOOM, s * 1.25))}
          >
            <Icon name="plus" />
          </button>
        </div>
      </div>
    </div>
  );
});
