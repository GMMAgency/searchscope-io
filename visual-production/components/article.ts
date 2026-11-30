/**
 * Geometry helpers for article graphics (styling lives in foundation/brand.css). Lines are drawn in a 0..100
 * box with non-scaling strokes so a chart stretches to its container without
 * distorting; points that must stay round are placed as HTML at percentages.
 */
import { html, raw, type Raw } from '../engine/html';

export interface Spark {
  d: string;
  pts: { x: number; y: number }[];
  /** Percent position of point i, for HTML overlays. */
  at: (i: number) => { left: string; top: string };
}

export function spark(values: (number | null)[], o: { min?: number; max?: number; invert?: boolean; padY?: number } = {}): Spark {
  const vals = values.filter((v): v is number => v !== null);
  const min = o.min ?? Math.min(...vals);
  const max = o.max ?? Math.max(...vals);
  const pad = o.padY ?? 8;
  const n = values.length;
  const x = (i: number) => (n === 1 ? 50 : (i / (n - 1)) * 100);
  const y = (v: number) => {
    const f = (v - min) / (max - min || 1);
    return pad + (o.invert ? f : 1 - f) * (100 - pad * 2);
  };
  let d = '';
  let pen = false;
  const pts: { x: number; y: number }[] = [];
  values.forEach((v, i) => {
    if (v === null) {
      pen = false;
      return;
    }
    const p = { x: x(i), y: y(v) };
    pts[i] = p;
    d += `${pen ? 'L' : 'M'}${p.x.toFixed(2)},${p.y.toFixed(2)}`;
    pen = true;
  });
  return { d, pts, at: (i) => ({ left: `${pts[i].x}%`, top: `${pts[i].y}%` }) };
}

/** A line in a stretchable 100x100 box. */
export function lineSvg(paths: { d: string; cls?: string; dash?: boolean }[], extra: Raw = raw('')): Raw {
  return html`<svg class="bx-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${extra}${paths.map(
    (p) => html`<path class="ns ${p.cls ?? ''}" d="${p.d}" fill="none" ${raw(p.dash ? 'stroke-dasharray="5 4"' : '')}/>`,
  )}</svg>`;
}
