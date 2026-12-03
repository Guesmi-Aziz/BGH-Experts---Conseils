import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../lib/motion';

const easeOut = (t) => 1 - (1 - t) ** 3;

/**
 * Smoothly moves a displayed number to `target` when it changes (e.g. after a
 * correction is accepted and the backend returns a new value). The first value
 * is shown as-is; only changes are animated. Intermediate frames are rounded,
 * so a duration never shows "71 h 04,6". Instant under reduced motion.
 */
export function useAnimatedNumber(target, { duration = 700 } = {}) {
  const [shown, setShown] = useState(target);
  const fromRef = useRef(target);
  const frame = useRef(0);

  useEffect(() => {
    if (typeof target !== 'number') {
      setShown(target);
      return undefined;
    }
    const from = typeof fromRef.current === 'number' ? fromRef.current : target;
    fromRef.current = target;
    if (from === target || prefersReducedMotion()) {
      setShown(target);
      return undefined;
    }
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      setShown(t === 1 ? target : Math.round(from + (target - from) * easeOut(t)));
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [target, duration]);

  return shown;
}
