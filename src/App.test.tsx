// @vitest-environment jsdom
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { ANIMATION_DURATION_MS } from './hooks/useTransformation';

let reduced = false;
let frames: Map<number, FrameRequestCallback>;
let preference: EventTarget;
let next = 0;
function tick(time: number) {
  const callbacks = [...frames.values()];
  frames.clear();
  act(() => callbacks.forEach((callback) => callback(time)));
}
const button = (name: string) => screen.getByRole('button', { name });
const entry = (i: number, j: number) =>
  screen.getByLabelText('Matrix row ' + i + ' column ' + j) as HTMLInputElement;
const progress = () => screen.getByRole('slider') as HTMLInputElement;
const read = (id: string) => screen.getByTestId(id).textContent;
const click = (name: string) => fireEvent.click(button(name));
const plane = () => screen.getByTestId('plane');
const change = (input: HTMLElement, value: string) =>
  fireEvent.change(input, { target: { value } });
beforeEach(() => {
  reduced = false;
  frames = new Map();
  preference = new EventTarget();
  vi.stubGlobal('matchMedia', () => Object.assign(preference, { matches: reduced }));
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    frames.set(++next, cb);
    return next;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'DOMPoint',
    class {
      constructor(
        public x: number,
        public y: number,
      ) {}
      matrixTransform() {
        return this;
      }
    },
  );
  Object.assign(SVGSVGElement.prototype, {
    getScreenCTM: () => ({ inverse: () => ({}) }),
    setPointerCapture: vi.fn(),
  });
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      this.open = false;
    },
  });
  render(<App />);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it.each([
  ['Rotate', '1', 'preserved'],
  ['Reflect', '-1', 'reversed'],
  ['Scale', '3', 'preserved'],
  ['Shear', '1', 'preserved'],
  ['Collapse', '0', 'collapsed'],
])('selects %s and updates every view', (name, det, orientation) => {
  click(name);
  expect(read('determinant')).toBe(det);
  expect(read('frame-orientation')).toBe(orientation);
  expect(read('frame-area')).toBe(Math.abs(Number(det)) + ' unit²');
  expect(button(name).getAttribute('aria-pressed')).toBe('true');
  expect(document.querySelector('.katex-error')).toBeNull();
});
it('edits all four entries and restores cancelled edits', async () => {
  const user = userEvent.setup();
  for (const [i, j, value] of [
    [1, 1, '2'],
    [1, 2, '1/2'],
    [2, 1, '−1'],
    [2, 2, '3'],
  ] as const) {
    const input = entry(i, j);
    await user.clear(input);
    await user.type(input, value);
    await user.keyboard('{Enter}');
  }
  expect(entry(1, 2).value).toBe('1/2');
  expect(read('determinant')).toBe('6.5');
  await user.clear(entry(1, 1));
  await user.type(entry(1, 1), '9');
  await user.keyboard('{Escape}');
  expect(entry(1, 1).value).toBe('2');
  expect(read('determinant')).toBe('6.5');
});
it('preserves the last valid number during an invalid draft', () => {
  const field = entry(1, 1);
  fireEvent.focus(field);
  change(field, '1/0');
  expect(field.getAttribute('aria-invalid')).toBe('true');
  expect(read('determinant')).toBe('1.875');
  fireEvent.blur(field);
  expect(field.value).toBe('1.5');
});
it('pastes two rows, including fractions, atomically', async () => {
  const user = userEvent.setup();
  await user.click(entry(1, 1));
  await user.paste('1 ½\n0 3');
  expect(entry(1, 2).value).toBe('0.5');
  expect(read('determinant')).toBe('3');
});
it('separates the target from the reflection midpoint and locks handles during scrubbing', () => {
  click('Reflect');
  change(progress(), '0.5');
  expect(read('frame-area')).toBe('0 unit²');
  expect(read('determinant')).toBe('-1');
  const handle = screen.getByTestId('basis-handle-1');
  expect(handle.getAttribute('aria-disabled')).toBe('true');
  fireEvent.keyDown(handle, { key: 'ArrowLeft' });
  expect(entry(1, 2).value).toBe('0');
});
it('plays, pauses, resumes, replays and cancels on an edit', () => {
  click('Animate transformation');
  tick(0);
  tick(ANIMATION_DURATION_MS / 2);
  expect(progress().value).toBe('0.5');
  click('Pause transformation');
  expect(frames.size).toBe(0);
  click('Animate transformation');
  tick(3000);
  tick(3000 + ANIMATION_DURATION_MS / 2);
  expect(progress().value).toBe('1');
  click('Animate transformation');
  expect(progress().value).toBe('0');
  click('Scale');
  expect(frames.size).toBe(0);
  expect(progress().value).toBe('1');
});
it('cancels on scrub, visibility change, unmount, and live reduced-motion preference', () => {
  click('Animate transformation');
  change(progress(), '0.25');
  expect(frames.size).toBe(0);
  click('Animate transformation');
  Object.defineProperty(document, 'hidden', { value: true, configurable: true });
  fireEvent(document, new Event('visibilitychange'));
  expect(frames.size).toBe(0);
  Reflect.deleteProperty(document, 'hidden');
  click('Animate transformation');
  act(() => {
    Object.assign(preference, { matches: true });
    preference.dispatchEvent(new Event('change'));
  });
  expect(progress().value).toBe('1');
  expect(frames.size).toBe(0);
  reduced = true;
  change(progress(), '0.2');
  click('Animate transformation');
  expect(progress().value).toBe('1');
  expect(frames.size).toBe(0);
  reduced = false;
  click('Animate transformation');
  cleanup();
  expect(frames.size).toBe(0);
});
it('moves both handles by keyboard, including Shift, without rounding the other axis', () => {
  fireEvent.keyDown(screen.getByTestId('basis-handle-1'), { key: 'ArrowUp', shiftKey: true });
  expect(entry(1, 2).value).toBe('0.75');
  expect(entry(2, 2).value).toBe('2');
  fireEvent.keyDown(screen.getByTestId('basis-handle-0'), { key: 'ArrowLeft' });
  expect(entry(1, 1).value).toBe('1.4');
});
it('drags both vectors, ignores a second pointer and stops after cancellation', () => {
  for (const column of [0, 1]) {
    const handle = screen.getByTestId('basis-handle-' + column);
    const dot = handle.querySelector('.handle-dot')!;
    const start = {
      pointerId: 1,
      button: 0,
      clientX: Number(dot.getAttribute('cx')),
      clientY: Number(dot.getAttribute('cy')),
    };
    fireEvent.pointerDown(handle, start);
    fireEvent.pointerMove(plane(), { ...start, pointerId: 2, clientX: 0 });
    fireEvent.pointerMove(plane(), {
      ...start,
      clientX: start.clientX + 48,
      clientY: start.clientY - 48,
    });
    fireEvent.pointerCancel(plane(), start);
    fireEvent.pointerMove(plane(), start);
    expect(entry(1, column + 1).value).toBe(column === 0 ? '2' : '1.25');
    expect(entry(2, column + 1).value).toBe(column === 0 ? '1' : '2');
  }
});
it('pans, zooms, recenters and resets the layers and matrix', () => {
  const start = { pointerId: 1, button: 0, clientX: 100, clientY: 100 },
    x = Number(plane().dataset.originX);
  fireEvent.pointerDown(plane(), start);
  fireEvent.pointerMove(plane(), { ...start, clientX: 180 });
  fireEvent.pointerUp(plane(), start);
  expect(Number(plane().dataset.originX)).toBe(x + 80);
  click('Zoom in');
  expect(Number(plane().dataset.scale)).toBe(120);
  click('Zoom out');
  expect(Number(plane().dataset.scale)).toBe(96);
  click('Recenter view');
  expect(Number(plane().dataset.originX)).toBe(x);
  expect(read('determinant')).toBe('1.875');
  for (const label of ['Transformed grid', 'Unit square'])
    fireEvent.click(screen.getByLabelText(label));
  expect(document.querySelector('.transformed-grid,.unit-square')).toBeNull();
  click('Zoom in');
  click('Reset transformation');
  expect(document.querySelectorAll('.transformed-grid,.unit-square')).toHaveLength(2);
  expect(read('determinant')).toBe('1');
  expect(Number(plane().dataset.scale)).toBe(96);
});
it('opens and dismisses the guide and checks its equations', () => {
  click('Guide');
  expect(screen.getByRole('dialog')).toBeTruthy();
  expect(document.querySelector('.katex-error')).toBeNull();
  click('Close guide');
  expect(screen.queryByRole('dialog')).toBeNull();
  click('Guide');
  fireEvent.click(screen.getByRole('dialog'));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('edits all nine entries, accepts a pasted spatial matrix and remembers each target', () => {
  click('Scale');
  click('3D');
  for (let i = 1; i <= 3; i++)
    for (let j = 1; j <= 3; j++) {
      change(entry(i, j), i === j ? '1/2' : '0');
    }
  expect(read('determinant')).toBe('0.125');
  fireEvent.paste(entry(2, 2), { clipboardData: { getData: () => '1 0 0\n0 1 0\n0 0 −½' } });
  expect(read('frame-volume')).toBe('0.5 unit³');
  expect(read('frame-orientation')).toBe('reversed');
  click('2D');
  expect(read('determinant')).toBe('3');
  click('3D');
  expect(read('determinant')).toBe('-0.5');
  click('Reset transformation');
  expect(read('determinant')).toBe('1');
});
it('animates and scrubs a reflection through a plane', () => {
  click('3D');
  for (const [preset, det] of [
    ['Rotate', '1'],
    ['Shear', '1'],
    ['Scale', '3'],
    ['Collapse', '0'],
    ['Reflect', '-1'],
  ]) {
    click(preset);
    expect(read('determinant')).toBe(det);
    expect(read('matrix-rank')).toContain(
      det === '0' ? 'Rank 2 · Not invertible' : 'Rank 3 · Invertible',
    );
  }
  click('Animate transformation');
  tick(0);
  tick(ANIMATION_DURATION_MS / 2);
  expect(read('frame-volume')).toBe('0 unit³');
  expect(read('frame-rank')).toBe('2');
  click('Pause transformation');
  change(progress(), '.75');
  expect(read('frame-volume')).toBe('0.5 unit³');
  expect(read('frame-orientation')).toBe('reversed');
  expect(document.querySelector('.katex-error')).toBeNull();
});
it('orbits, zooms, resets and toggles the reference geometry', () => {
  click('3D');
  const view = screen.getByTestId('diagram');
  const points = () =>
    screen
      .getByTestId('transformed-cube')
      .querySelector('polygon')!
      .getAttribute('points')!
      .split(/[ ,]/)
      .map((n) => Number(n).toFixed(6));
  const initial = points();
  fireEvent.keyDown(view, { key: 'ArrowUp' });
  expect(points()).not.toEqual(initial);
  click('Zoom in');
  expect(view.dataset.zoom).toBe('1.25');
  click('Zoom out');
  expect(view.dataset.zoom).toBe('1');
  click('Reset camera');
  expect(points()).toEqual(initial);
  fireEvent.click(screen.getByLabelText('Reference grid'));
  fireEvent.click(screen.getByLabelText('Unit cube'));
  expect(screen.queryByTestId('reference-cube')).toBeNull();
  expect(screen.queryByTestId('scene-grid')).toBeNull();
  click('Reset transformation');
  expect(screen.getByTestId('reference-cube')).toBeTruthy();
});
it.each(['2D', '3D'])('keeps all vector constructions synchronized in %s', (dimension) => {
  click('Vectors');
  click(dimension);
  const spatial = dimension === '3D';
  change(screen.getByLabelText('Vector u'), spatial ? '(3,0,0)' : '(3,0)');
  change(screen.getByLabelText('Vector v'), spatial ? '⟨0,4,0⟩' : '⟨0,4⟩');
  const answer = () =>
    screen.getByTestId('vector-result').querySelector('.katex-html')!.textContent!;
  for (const [op, result] of [
    ['Subtract', spatial ? '(3,−4,0)' : '(3,−4)'],
    ['Dot product', '=0'],
    ['Angle', '90'],
    ['Projection', spatial ? '(0,0,0)' : '(0,0)'],
    ['Magnitudes', '=3,4'],
    ['Cross product', '(0,0,12)'],
    ['Add', spatial ? '(3,4,0)' : '(3,4)'],
    ['Scalar multiplication', '−1.5'],
  ]) {
    click(op);
    expect(answer()).toContain(result);
    expect(screen.getByTestId('diagram').innerHTML).not.toMatch(/NaN|Infinity/);
    expect(document.querySelector('.katex-error')).toBeNull();
  }
  change(screen.getByLabelText('Scalar k'), '√4');
  expect(answer()).toContain('6');
  click('Reset vectors');
  expect(button('Add').getAttribute('aria-pressed')).toBe('true');
});
it('pastes a column and handles invalid and zero vectors', () => {
  click('Vectors');
  click('Projection');
  const v = screen.getByLabelText('Vector v');
  fireEvent.paste(v, { clipboardData: { getData: () => '0\n0' } });
  expect(read('vector-result')).toContain('undefined');
  click('Angle');
  expect(read('vector-result')).toContain('undefined');
  change(v, '(1,');
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(screen.queryByTestId('diagram')).toBeNull();
  change(v, '(1,2)');
  expect(screen.getByTestId('diagram')).toBeTruthy();
});

const equation = (i: number) => screen.getByLabelText('Equation ' + i) as HTMLInputElement;
const aug = (i: number, j: string) =>
  screen.getByLabelText(
    'Augmented row ' + i + ' ' + (j === 'constant' ? j : 'coefficient of ' + j),
  ) as HTMLInputElement;
it('synchronizes equation and coefficient edits, including invalid drafts and paste', () => {
  click('Systems');
  expect(read('system-kind')).toBe('Unique solution');
  change(equation(1), 'x/2 + ⅓y = 5');
  expect(aug(1, 'x').value).toBe('1/2');
  expect(aug(1, 'y').value).toBe('1/3');
  change(aug(1, 'y'), '-2');
  expect(equation(1).value).toBe('1/2x − 2y = 5');
  change(equation(1), 'xy = 1');
  expect(equation(1).getAttribute('aria-invalid')).toBe('true');
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(screen.queryByTestId('system-kind')).toBeNull();
  change(equation(1), 'πx − y = 4');
  expect(aug(1, 'x').value).toBe('π');
  fireEvent.paste(aug(2, 'constant'), { clipboardData: { getData: () => '2 0 | 1\n0 3 | 2' } });
  expect(equation(2).value).toBe('3y = 2');
  expect(read('system-solution')).toContain('\\frac{1}{2}');
  expect(read('system-solution')).toContain('\\frac{2}{3}');
  change(aug(2, 'x'), '1/0');
  expect(screen.getByRole('alert')).toBeTruthy();
  click('Reset system');
  expect(equation(1).value).toBe('x + y = 3');
});
it('changes row geometry while keeping the intersection stationary, including backward and jump controls', () => {
  click('Systems');
  const point = () => screen.getByTestId('solution-point').innerHTML;
  const shape = () => screen.getByTestId('system-geometry').innerHTML;
  const p = point(),
    start = shape();
  expect((button('Previous step') as HTMLButtonElement).disabled).toBe(true);
  click('Next step');
  expect(point()).toBe(p);
  expect(shape()).not.toBe(start);
  expect(document.querySelectorAll('.affected').length).toBe(2);
  click('Previous step');
  expect(shape()).toBe(start);
  click('REF');
  expect(document.querySelectorAll('.pivot').length).toBe(2);
  click('RREF');
  expect((button('Next step') as HTMLButtonElement).disabled).toBe(true);
  expect(point()).toBe(p);
  click('Original');
  expect(shape()).toBe(start);
  click('Next step');
  change(aug(1, 'constant'), '0');
  expect(button('Original').getAttribute('aria-pressed')).toBe('true');
});
it('shows the solution line, solution plane, all points and the empty set', () => {
  click('Systems');
  click('Parallel lines');
  expect(read('system-kind')).toBe('No solution');
  click('Coincident');
  expect(document.querySelector('[data-surface="Solution line"]')).toBeTruthy();
  click('3D');
  click('Infinitely many');
  expect(read('system-solution')).toContain('s\\in');
  expect(document.querySelector('[data-surface="Solution line"]')).toBeTruthy();
  click('Coincident');
  expect(document.querySelector('[data-surface="Solution plane"]')).toBeTruthy();
  click('Inconsistent');
  expect(read('system-ranks')).toContain('= 3');
  click('RREF');
  expect(screen.getByText(/has no points/)).toBeTruthy();
  click('Homogeneous');
  expect(read('system-kind')).toBe('Infinitely many solutions');
  click('Remove row');
  click('Remove row');
  expect((button('Remove row') as HTMLButtonElement).disabled).toBe(true);
  change(equation(1), '0 = 0');
  expect(read('system-kind')).toBe('Infinitely many solutions');
  expect(read('system-ranks')).toContain('= 0');
  click('Add row');
  click('Add row');
  expect((button('Add row') as HTMLButtonElement).disabled).toBe(true);
  expect(document.querySelector('.katex-error')).toBeNull();
});
it('keeps independent systems, matrices, and vectors on workspace changes', () => {
  click('Reflect');
  click('Systems');
  change(equation(1), 'y = 2');
  click('3D');
  change(equation(2), 'z = 3');
  click('Zoom in');
  expect(screen.getByTestId('diagram').dataset.zoom).toBe('1.25');
  click('Reset camera');
  click('Vectors');
  click('Projection');
  click('Systems');
  expect(equation(2).value).toBe('z = 3');
  click('2D');
  expect(equation(1).value).toBe('y = 2');
  click('Matrices');
  expect(read('determinant')).toBe('-1');
});

it('supports keyboard entry, visible errors, labelled controls and reversible keyboard steps', async () => {
  const user = userEvent.setup();
  button('Systems').focus();
  await user.keyboard('{Enter}');
  expect(button('Systems').getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('region', { name: 'System visualizer' })).toBeTruthy();
  expect(
    screen.getByRole('table', { name: 'Current augmented matrix and equivalent equations' }),
  ).toBeTruthy();
  for (const input of screen.getAllByRole('textbox'))
    expect(input.getAttribute('aria-label')).toBeTruthy();
  equation(1).focus();
  await user.tab();
  expect(document.activeElement).toBe(equation(2));
  await user.clear(equation(2));
  expect(equation(2).getAttribute('aria-describedby')).toContain(screen.getByRole('alert').id);
  await user.keyboard('x - y = 1');
  expect(read('system-kind')).toBe('Unique solution');
  button('Next step').focus();
  await user.keyboard(' ');
  expect(screen.getByText('Step 1 of 3')).toBeTruthy();
  button('Previous step').focus();
  await user.keyboard('{Enter}');
  expect(screen.getByText('Step 0 of 3')).toBeTruthy();
});

it('copies a link without navigating, then restores all workspaces on a fresh mount', async () => {
  const user = userEvent.setup();
  const original = location.href;
  change(entry(1, 1), '√2/2');
  click('Vectors');
  change(screen.getByLabelText('Vector u'), '(½, −π)');
  click('Projection');
  click('Systems');
  click('3D');
  change(equation(2), 'x + ⅓y = 4');
  click('Next step');
  const vertices = () =>
    Array.from(screen.getByTestId('system-geometry').querySelectorAll('polygon')).flatMap((p) =>
      p.getAttribute('points')!.split(/[ ,]/).map(Number),
    );
  const shape = vertices();
  expect(shape).toHaveLength(24);
  await user.click(button('Share'));
  expect(screen.getByText('Link copied')).toBeTruthy();
  const url = await navigator.clipboard.readText();
  expect(location.href).toBe(original);
  cleanup();
  try {
    history.replaceState(null, '', url);
    render(<App />);
    expect(equation(2).value).toBe('x + ⅓y = 4');
    expect(screen.getByText(/Step 1 of/)).toBeTruthy();
    expect(vertices()).toEqual(shape.map((x) => expect.closeTo(x, 8)));
    click('2D');
    click('Vectors');
    expect((screen.getByLabelText('Vector u') as HTMLInputElement).value).toBe('(½, −π)');
    expect(button('Projection').getAttribute('aria-pressed')).toBe('true');
    click('Matrices');
    expect(entry(1, 1).value).toBe('√2/2');
  } finally {
    history.replaceState(null, '', original);
  }
});
it('offers a selectable link when clipboard permission is unavailable', async () => {
  const user = userEvent.setup();
  const spy = vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
  try {
    await user.click(button('Share'));
    expect((screen.getByLabelText('Workspace link') as HTMLInputElement).value).toContain(
      '#basis=1.',
    );
    click('Close share dialog');
  } finally {
    spy.mockRestore();
  }
});
it('hides free-variable labels only for inconsistent systems', () => {
  click('Systems');
  click('Parallel lines');
  expect(screen.queryByText(/Free variables/)).toBeNull();
  click('3D');
  click('Inconsistent');
  click('RREF');
  expect(screen.queryByText(/Free variables/)).toBeNull();
  click('Coincident');
  expect(screen.getByText(/Free variables/)).toBeTruthy();
});

it('explores both subspaces, edits the input and returns to the paused transformation', () => {
  change(progress(), '.25');
  click('Subspaces');
  expect(read('rank-nullity')).toContain('Rank 2 + nullity 0 = 2');
  const dim = (name: string) =>
    document.querySelector('[data-space="' + name + '"]')?.getAttribute('data-dimension');
  expect(dim('Column space')).toBe('2');
  expect(dim('Null space')).toBe('0');
  const v = screen.getByLabelText('Input vector v');
  change(v, '(1,');
  expect(screen.getByRole('alert')).toBeTruthy();
  change(v, '(2, 0)');
  expect(screen.getByTestId('probe-result').querySelector('.katex-html')!.textContent).toContain(
    '(3,1)',
  );
  fireEvent.click(screen.getByLabelText('Column space'));
  expect(dim('Column space')).toBeUndefined();
  click('← Transformation');
  expect(progress().value).toBe('0.25');
  click('Collapse');
  click('Subspaces');
  expect(dim('Null space')).toBe('1');
  click('Use null vector');
  expect(screen.getByText(/This nonzero input/)).toBeTruthy();
  click('3D');
  click('Collapse');
  fireEvent.click(screen.getByLabelText('Column space'));
  expect(dim('Column space')).toBe('2');
  expect(dim('Null space')).toBe('1');
  click('Use null vector');
  expect(screen.getByText(/This nonzero input/)).toBeTruthy();
  fireEvent.paste(entry(1, 1), { clipboardData: { getData: () => '0 0 0;0 0 0;0 0 0' } });
  expect(read('rank-nullity')).toContain('Rank 0 + nullity 3 = 3');
  expect(dim('Column space')).toBe('0');
  expect(dim('Null space')).toBe('3');
  click('Use null vector');
  click('Next null vector');
  expect((screen.getByLabelText('Input vector v') as HTMLInputElement).value).toBe('(0, 1, 0)');
  expect(document.querySelector('.katex-error')).toBeNull();
  expect(document.querySelector('.space-pair')!.innerHTML).not.toMatch(/NaN|Infinity/);
});
it('restores a shared subspace view, selected kernel direction and typed input in both dimensions', async () => {
  const user = userEvent.setup(),
    original = location.href;
  click('Subspaces');
  change(screen.getByLabelText('Input vector v'), '⟨½, 3⟩');
  click('3D');
  click('Collapse');
  click('Use null vector');
  fireEvent.click(screen.getByLabelText('Column space'));
  await user.click(button('Share'));
  const url = await navigator.clipboard.readText();
  cleanup();
  try {
    history.replaceState(null, '', url);
    render(<App />);
    expect(read('rank-nullity')).toContain('Rank 2 + nullity 1 = 3');
    expect(screen.getByText(/This nonzero input/)).toBeTruthy();
    expect((screen.getByLabelText('Column space') as HTMLInputElement).checked).toBe(false);
    click('2D');
    expect((screen.getByLabelText('Input vector v') as HTMLInputElement).value).toBe('⟨½, 3⟩');
  } finally {
    history.replaceState(null, '', original);
  }
});

it('holds a chosen null input fixed when comparing matrices, including pasted fractions', () => {
  fireEvent.paste(entry(1, 1), { clipboardData: { getData: () => '1/3 1;1 3' } });
  expect(read('determinant')).toBe('0');
  click('Subspaces');
  click('Use null vector');
  const v = screen.getByLabelText('Input vector v') as HTMLInputElement;
  expect(v.value).toBe('(-3, 1)');
  click('Show nonzero image');
  expect(v.value).toBe('(1, 0)');
  expect(read('probe-result')).toContain('frac');
  click('Use null vector');
  click('Scale');
  expect(v.value).toBe('(-3, 1)');
  expect(screen.getByText(/Every image|every possible output/)).toBeTruthy();
});

it('preserves a small nonzero pivot hidden by ordinary decimal display rounding', () => {
  fireEvent.paste(entry(1, 1), { clipboardData: { getData: () => '1 1;1 1.000000000000001' } });
  expect(entry(2, 2).value).toBe('1.000000000000001');
  click('Subspaces');
  expect(read('rank-nullity')).toContain('Rank 2 + nullity 0 = 2');
  change(entry(2, 2), '1');
  expect(read('rank-nullity')).toContain('Rank 1 + nullity 1 = 2');
});

const eigenButton = (i: number) =>
  screen.getByRole('button', { name: new RegExp('^Eigenvalue ' + i + ',') });
const eigenShape = () =>
  document.querySelector('[data-space="Eigenspace"]')?.getAttribute('data-dimension');
it('scrubs an eigenvector through zero, animates, pauses and restores the main timeline', () => {
  click('Reflect');
  change(progress(), '.4');
  click('Eigenvalues');
  fireEvent.click(eigenButton(2));
  expect(screen.getByText(/reverses each vector/)).toBeTruthy();
  change(progress(), '.5');
  expect(screen.getByRole('img', { name: /Current image \(0, 0\)/ })).toBeTruthy();
  click('Animate eigenvector');
  tick(0);
  tick(ANIMATION_DURATION_MS / 4);
  expect(progress().value).toBe('0.75');
  click('Pause eigenvector');
  expect(frames.size).toBe(0);
  click('← Transformation');
  expect(progress().value).toBe('0.4');
  click('Subspaces');
  expect(read('rank-nullity')).toContain('Rank 2');
});
it('switches between a real line, complex conjugate roots and repeated eigenvalues', () => {
  click('Eigenvalues');
  click('Rotate');
  expect(screen.getByText(/no real eigenvectors/)).toBeTruthy();
  expect(eigenShape()).toBeUndefined();
  expect(screen.queryByRole('slider')).toBeNull();
  fireEvent.click(eigenButton(2));
  expect(eigenButton(2).getAttribute('aria-pressed')).toBe('true');
  click('3D');
  click('Rotate');
  expect(eigenShape()).toBe('1');
  fireEvent.click(eigenButton(3));
  expect(screen.getByText(/complex conjugates/)).toBeTruthy();
  expect(screen.getByRole('img', { name: /complex plane/ })).toBeTruthy();
  click('Shear');
  expect(eigenShape()).toBe('2');
  expect(screen.getByText(/defective/)).toBeTruthy();
  fireEvent.click(button('Basis vector 2, 0, 1, 0'));
  expect(screen.getByRole('img', { name: /Input \(0, 1, 0\)/ })).toBeTruthy();
  click('Collapse');
  fireEvent.click(eigenButton(2));
  expect(screen.getByText(/null space/)).toBeTruthy();
  expect(eigenShape()).toBe('1');
  fireEvent.paste(entry(1, 1), { clipboardData: { getData: () => '0 0 0;0 0 0;0 0 0' } });
  expect(eigenShape()).toBe('3');
  expect(screen.getByText(/Every nonzero vector/)).toBeTruthy();
  expect(document.querySelector('.katex-error')).toBeNull();
  expect(screen.getByTestId('diagram').innerHTML).not.toMatch(/NaN|Infinity/);
});
it('shares the selected repeated eigenvalue, its vector and progress without losing normal playback', async () => {
  const user = userEvent.setup(),
    original = location.href;
  click('3D');
  fireEvent.paste(entry(1, 1), { clipboardData: { getData: () => '2 0 0;0 1/3 0;0 0 1/3' } });
  change(progress(), '.3');
  click('Eigenvalues');
  fireEvent.click(eigenButton(2));
  click('Basis vector 2, 0, 0, 1');
  change(progress(), '.625');
  await user.click(button('Share'));
  const url = await navigator.clipboard.readText();
  cleanup();
  try {
    history.replaceState(null, '', url);
    render(<App />);
    expect(eigenButton(2).getAttribute('aria-pressed')).toBe('true');
    expect(button('Basis vector 2, 0, 0, 1').getAttribute('aria-pressed')).toBe('true');
    expect(progress().value).toBe('0.625');
    expect(entry(2, 2).value).toBe('1/3');
    click('← Transformation');
    expect(progress().value).toBe('0.3');
  } finally {
    history.replaceState(null, '', original);
  }
});
