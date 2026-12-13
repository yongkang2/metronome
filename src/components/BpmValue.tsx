import { useEffect, useRef } from 'react';

/**
 * The giant BPM counter. It rolls to the next value over 190 ms and gives a
 * small pop on any change of four or more, matching the desktop build.
 */
export function BpmValue({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  const frame = useRef(0);
  const popTimer = useRef(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = shown.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (Math.abs(value - from) >= 4) {
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');
      clearTimeout(popTimer.current);
      popTimer.current = window.setTimeout(() => el.classList.remove('pop'), 320);
    }

    if (from === value || reduce) {
      el.textContent = String(value);
      shown.current = value;
      return;
    }

    cancelAnimationFrame(frame.current);
    const t0 = performance.now();
    const dur = 190;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      const next = Math.round(from + (value - from) * eased);
      el.textContent = String(next);
      shown.current = next;
      if (p < 1) frame.current = requestAnimationFrame(step);
      else {
        el.textContent = String(value);
        shown.current = value;
      }
    };
    frame.current = requestAnimationFrame(step);

    return () => cancelAnimationFrame(frame.current);
  }, [value]);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      clearTimeout(popTimer.current);
    },
    [],
  );

  return (
    <span id="bpm" ref={ref}>
      {value}
    </span>
  );
}