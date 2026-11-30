/**
 * Easing. The system has one curve, cubic-bezier(.22, 1, .36, 1), and three
 * durations (160 / 280 / 600 ms). Nothing elastic, nothing springy.
 */

export type Ease = (p: number) => number;

/** Exact cubic-bezier solver (same maths as CSS), so preview and render match. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dsx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  const solve = (x: number) => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const e = sx(t) - x;
      if (Math.abs(e) < 1e-6) return t;
      const d = dsx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= e / d;
    }
    let lo = 0, hi = 1;
    t = x;
    while (lo < hi) {
      const v = sx(t);
      if (Math.abs(v - x) < 1e-6) return t;
      if (x > v) lo = t; else hi = t;
      t = (hi - lo) / 2 + lo;
      if (hi - lo < 1e-7) break;
    }
    return t;
  };
  return (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : sy(solve(p)));
}

export const ease = {
  /** The house curve. */
  out: cubicBezier(0.22, 1, 0.36, 1),
  /** For the rare move where both ends matter (an object travelling between positions). */
  inOut: cubicBezier(0.65, 0, 0.35, 1),
  linear: (p: number) => p,
};

/** Durations in seconds, from the motion tokens. */
export const dur = { fast: 0.16, std: 0.28, slow: 0.6 } as const;
