import { useCallback, useEffect, useRef, useState } from 'react';
import { clampProgress } from '../math/linear';

export const ANIMATION_DURATION_MS = 2200;

/** A dimension-independent clock: it emits progress, never geometry. */
export function useTransformation() {
  const [progress, setProgress] = useState(1);
  const [playing, setPlaying] = useState(false);
  const current = useRef(1);
  const request = useRef(0);
  const setFrame = useCallback((value: number) => {
    current.current = value;
    setProgress(value);
  }, []);
  const pause = useCallback(() => {
    cancelAnimationFrame(request.current);
    setPlaying(false);
  }, []);
  const seek = useCallback(
    (value: number) => {
      const next = clampProgress(value);
      pause();
      setFrame(next);
    },
    [pause, setFrame],
  );
  const play = useCallback(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      seek(1);
      return;
    }
    if (current.current >= 1) setFrame(0);
    setPlaying(true);
  }, [seek, setFrame]);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const changed = () => {
      if (preference.matches) seek(1);
    };
    const hidden = () => {
      if (document.hidden) pause();
    };
    preference.addEventListener('change', changed);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      preference.removeEventListener('change', changed);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [pause, seek]);

  useEffect(() => {
    if (!playing) return;
    let start: number | undefined;
    const from = current.current;
    const duration = ANIMATION_DURATION_MS * (1 - from);
    const tick = (now: number) => {
      start ??= now;
      const elapsed = duration === 0 ? 1 : Math.min(1, (now - start) / duration);
      const eased = elapsed * elapsed * (3 - 2 * elapsed);
      setFrame(from + (1 - from) * eased);
      if (elapsed < 1) request.current = requestAnimationFrame(tick);
      else setPlaying(false);
    };
    request.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request.current);
  }, [playing, setFrame]);

  return { progress, playing, seek, play, pause };
}
