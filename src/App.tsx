import { SystemsWorkspace } from './features/systems/SystemsWorkspace';
import { modes, defaults, restoreWorkspace, shareUrl, type MatrixTarget } from './workspace';
import { ShareButton } from './components/ShareButton';
import { useEffect, useCallback, useMemo, useRef, useState } from 'react';
import { Icon } from './components/Icon';
import { MathText } from './components/Math';
import { matrixModel } from './features/transformations/model';
import { Guide } from './components/Guide';
import { useTransformation } from './hooks/useTransformation';
import { EigenExplorer } from './features/transformations/EigenExplorer';
import { SubspaceExplorer } from './features/transformations/SubspaceExplorer';
import { MatrixPanel } from './features/transformations/MatrixPanel';
import { TransformationCanvas } from './features/transformations/TransformationCanvas';
import type { Preset } from './features/transformations/presets';
import { formatNumber, IDENTITY } from './math/linear2d';

import { IDENTITY3, transformedCube, CUBE } from './math/linear3d';
import type { Matrix } from './math/linear';
import { DiagramCanvas } from './features/space/DiagramCanvas';
import { VectorWorkspace } from './features/vectors/VectorWorkspace';
import { colored, numberTex, colors } from './rendering/diagram';
function frameEquation(matrix: Matrix) {
  return (
    'A(t)\\mathbf{v}=' +
    matrix
      .map(
        (_, j) =>
          'xyz'[j] +
          colored(
            j,
            '\\begin{bmatrix}' +
              matrix.map((row) => numberTex(row[j])).join('\\\\') +
              '\\end{bmatrix}',
          ),
      )
      .join('+')
  );
}

export default function App() {
  const [initial] = useState(defaults);
  const [dimension, setDimension] = useState(initial.dimension);
  const [mode, setMode] = useState(initial.mode);
  const [systems, setSystems] = useState(initial.systems);
  const [drafts, setDrafts] = useState(initial.drafts);
  const [eigen, setEigen] = useState(initial.eigen);
  const motion = useTransformation();
  const { seek: seekEigen } = motion;
  const resetEigen = useCallback(() => {
    setEigen((prev) => (prev.open ? { ...initial.eigen, open: true } : prev));
    seekEigen(1);
  }, [initial, seekEigen]);
  const [explorer, setExplorer] = useState(initial.explorer);
  const [targets, setTargets] = useState(initial.targets);
  const { matrix, presetId, notation } = targets[dimension];
  const model = useMemo(() => matrixModel(matrix, notation), [matrix, notation]);
  const spatial = dimension === 3;
  const [showGrid, setShowGrid] = useState(true);
  const [showSquare, setShowSquare] = useState(true);
  const [viewKey, setViewKey] = useState(0);
  const plane = useRef<HTMLElement>(null);
  const guide = useRef<HTMLDialogElement>(null);
  const { progress, playing, seek, play, pause } = useTransformation();
  // Read the fragment after hydration so server-rendered and standalone builds agree.
  useEffect(() => {
    function restore(event?: HashChangeEvent) {
      const { hash } = window.location;
      if (
        !hash.startsWith('#basis=') &&
        !(event && !hash && new URL(event.oldURL).hash.startsWith('#basis='))
      )
        return;
      const next = restoreWorkspace(hash);
      setMode(next.mode);
      setDimension(next.dimension);
      setTargets(next.targets);
      setExplorer(next.explorer);
      setEigen(next.eigen);
      seekEigen(next.eigen.progress);
      setSystems(next.systems);
      setDrafts(next.drafts);
      setShowGrid(next.showGrid);
      setShowSquare(next.showSquare);
      seek(next.progress);
      setViewKey((key) => key + 1);
    }
    restore();
    window.addEventListener('hashchange', restore);
    return () => window.removeEventListener('hashchange', restore);
  }, [seek, seekEigen]);
  const frame = model.frame(progress),
    info = frame.properties;
  const releaseExample = useCallback(() => {
    resetEigen();
    setExplorer((prev) =>
      typeof prev.probes[dimension] === 'number'
        ? { ...prev, probes: { ...prev.probes, [dimension]: initial.explorer.probes[dimension] } }
        : prev,
    );
  }, [dimension, initial, resetEigen]);
  const updateMatrix = useCallback(
    (next: Matrix, notation?: MatrixTarget['notation']) => {
      releaseExample();
      setTargets((prev) => ({ ...prev, [dimension]: { matrix: next, presetId: null, notation } }));
      seek(1);
    },
    [seek, dimension, releaseExample],
  );
  const choosePreset = useCallback(
    (preset: Preset<Matrix>) => {
      releaseExample();
      setTargets((prev) => ({
        ...prev,
        [dimension]: { matrix: preset.matrix, presetId: preset.id },
      }));
      if (window.matchMedia('(max-width: 850px)').matches) {
        plane.current?.scrollIntoView?.({
          block: 'start',
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'instant'
            : 'smooth',
        });
      }
      seek(1);
    },
    [seek, dimension, releaseExample],
  );
  const reset = () => {
    updateMatrix(spatial ? IDENTITY3 : IDENTITY);
    setExplorer((prev) => ({
      ...prev,
      probes: { ...prev.probes, [dimension]: initial.explorer.probes[dimension] },
    }));
    setShowGrid(true);
    setShowSquare(true);
    setViewKey((key) => key + 1);
  };
  return (
    <div className="basis-app">
      <a className="skip-link" href="#workspace">
        Skip to visualizer
      </a>
      <header className="site-header">
        <a
          className="brand"
          href="https://www.nickolasbelvedere.com/#projects"
          aria-label="Back to Nickolas Belvedere’s projects"
        >
          basis
        </a>
        <h1 className="sr-only">Basis · {mode === 'Matrices' ? 'Linear transformations' : mode}</h1>
        <div className="modes" role="group" aria-label="Workspace">
          {modes.map((name) => (
            <button
              key={name}
              aria-pressed={mode === name}
              onClick={() => {
                if (mode !== name) {
                  seek(1);
                  motion.pause();
                  setMode(name);
                }
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="dimensions" role="group" aria-label="Dimension">
          {([2, 3] as const).map((d) => (
            <button
              key={d}
              aria-pressed={dimension === d}
              onClick={() => {
                if (d !== dimension) {
                  seek(1);
                  resetEigen();
                  setDimension(d);
                  setShowGrid(true);
                  setShowSquare(true);
                }
              }}
            >
              {d}D
            </button>
          ))}
        </div>
        <ShareButton
          getLink={() =>
            shareUrl(window.location.href, {
              mode,
              dimension,
              targets,
              explorer,
              eigen: { ...eigen, progress: motion.progress },
              drafts,
              systems,
              progress,
              showGrid,
              showSquare,
            })
          }
        />
        <button
          className="guide-button"
          aria-label="Guide"
          onClick={() => {
            pause();
            motion.pause();
            guide.current?.showModal();
          }}
        >
          <Icon name="book" size={17} />
          <span>Guide</span>
        </button>
      </header>
      <main
        id="workspace"
        className={mode === 'Systems' ? 'workspace systems-workspace' : 'workspace'}
      >
        {mode === 'Systems' ? (
          <SystemsWorkspace
            key={dimension}
            dimension={dimension}
            state={systems[dimension]}
            onChange={(state) => setSystems((prev) => ({ ...prev, [dimension]: state }))}
          />
        ) : mode === 'Vectors' ? (
          <VectorWorkspace
            dimension={dimension}
            draft={drafts[dimension]}
            onChange={(draft) => setDrafts((prev) => ({ ...prev, [dimension]: draft }))}
          />
        ) : (
          <>
            <MatrixPanel
              key={dimension}
              model={model}
              presetId={presetId}
              notation={notation}
              onChange={updateMatrix}
              onPreset={choosePreset}
            />
            <section
              ref={plane}
              className={explorer.open || eigen.open ? 'visualizer exploring' : 'visualizer'}
              aria-label="Transformation visualizer"
            >
              {eigen.open ? (
                <EigenExplorer model={model} state={eigen} motion={motion} onChange={setEigen} />
              ) : explorer.open ? (
                <SubspaceExplorer model={model} state={explorer} onChange={setExplorer} />
              ) : (
                <>
                  <div className="frame-summary">
                    <div className="frame-equation">
                      <span className="caption">Current transformation</span>
                      <MathText tex={frameEquation(frame.transform)} />
                    </div>
                    <div className="frame-measures">
                      {spatial && (
                        <div className="frame-rank">
                          <span className="caption">Rank</span>
                          <span data-testid="frame-rank">{info.rank}</span>
                        </div>
                      )}
                      <div>
                        <span className="caption">{spatial ? 'Volume' : 'Area'}</span>
                        <output data-testid={spatial ? 'frame-volume' : 'frame-area'}>
                          {formatNumber('volumeScale' in info ? info.volumeScale : info.areaScale)}
                          <span className="unit"> {spatial ? 'unit³' : 'unit²'}</span>
                        </output>
                      </div>
                      <div>
                        <span className="caption">Orientation</span>
                        <span data-testid="frame-orientation">{info.orientation}</span>
                      </div>
                    </div>
                  </div>
                  {'cube' in frame ? (
                    <DiagramCanvas
                      key={viewKey}
                      spatial
                      grid={showGrid}
                      reference={showSquare}
                      cube={frame.cube}
                      fit={[...CUBE, ...transformedCube(frame.target)]}
                      diagram={{
                        arrows: frame.basis.map((to, i) => ({
                          from: [0, 0, 0],
                          to,
                          color: colors[i],
                          label: ['e₁′', 'e₂′', 'e₃′'][i],
                        })),
                        guides: [],
                      }}
                      description={
                        'Transformed cube. Volume ' +
                        formatNumber(frame.properties.volumeScale) +
                        '. Orientation ' +
                        info.orientation +
                        '.'
                      }
                    />
                  ) : (
                    <TransformationCanvas
                      key={viewKey}
                      frame={frame}
                      target={frame.target}
                      editable={progress === 1 && !playing}
                      grid={showGrid}
                      square={showSquare}
                      onChange={updateMatrix}
                    />
                  )}
                  <div className="playback">
                    <button
                      className={`play-button ${playing ? 'playing' : ''}`}
                      onClick={playing ? pause : play}
                      aria-label={playing ? 'Pause transformation' : 'Animate transformation'}
                    >
                      <Icon name={playing ? 'pause' : 'play'} size={18} />
                      <span>{playing ? 'Pause' : 'Animate'}</span>
                    </button>
                    <div className="timeline">
                      <div className="timeline-labels">
                        <label htmlFor="progress">Transformation</label>
                        <output htmlFor="progress">{Number((progress * 100).toFixed(1))}%</output>
                      </div>
                      <input
                        id="progress"
                        aria-label="Transformation progress"
                        type="range"
                        min="0"
                        max="1"
                        step="0.001"
                        value={progress}
                        onChange={(e) => seek(Number(e.target.value))}
                      />
                      <div className="timeline-endpoints">
                        <span>Identity</span>
                        <span>Target</span>
                      </div>
                    </div>
                    <button
                      className="reset-button"
                      aria-label="Reset transformation"
                      onClick={reset}
                    >
                      <Icon name="reset" size={18} />
                      <span>Reset</span>
                    </button>
                  </div>
                  <div className="workspace-footer">
                    <div className="layer-toggles">
                      <label>
                        <input
                          type="checkbox"
                          checked={showGrid}
                          onChange={(e) => setShowGrid(e.target.checked)}
                        />
                        {spatial ? 'Reference grid' : 'Transformed grid'}
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={showSquare}
                          onChange={(e) => setShowSquare(e.target.checked)}
                        />
                        {spatial ? 'Unit cube' : 'Unit square'}
                      </label>
                    </div>
                    <span className="path-note">
                      <MathText tex="A(t)=(1-t)I+tA" />
                    </span>
                    <div className="matrix-explorers">
                      {(['Subspaces', 'Eigenvalues'] as const).map((name) => (
                        <button
                          key={name}
                          className="open-spaces"
                          onClick={() => {
                            pause();
                            if (name === 'Subspaces') setExplorer({ ...explorer, open: true });
                            else {
                              setEigen({ ...initial.eigen, open: true });
                              seekEigen(1);
                            }
                            if (window.matchMedia('(max-width: 850px)').matches)
                              plane.current?.scrollIntoView?.({ block: 'start' });
                          }}
                        >
                          {name} <span aria-hidden="true">→</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </section>
          </>
        )}
      </main>
      <Guide dialogRef={guide} />
    </div>
  );
}
