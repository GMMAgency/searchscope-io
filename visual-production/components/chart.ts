/**
 * Chart primitives (Instrument v1.4 section 08).
 *
 * The chart shows the shape; the mono number nearby is the truth. Chrome is
 * monochrome and recessive, hues carry meaning only, one y-axis always, direct
 * labels at line ends, missing data drawn as missing.
 *
 * Line style carries what kind of number it is, the same way everywhere:
 *   measured / third-party  solid line
 *   estimated               dashed line
 *   observed (sampled runs) dots, no line between them
 */
import { s, h } from '../engine/dom';

export type SeriesStyle = 'measured' | 'third-party' | 'estimated' | 'observed';
export type SeriesColor = 'series-1' | 'series-2' | 'series-3' | 'series-4' | 'series-5' | 'rise' | 'fall' | 'weak' | 'flat';

export interface Series {
  id: string;
  label?: string;
  values: (number | null)[];
  style: SeriesStyle;
  color?: SeriesColor;
  /** Label at the line end (default true when label is set). */
  endLabel?: boolean;
  /** Text to show after the label at the end, e.g. the latest value. */
  endValue?: string;
}

export type Annotation =
  | { id: string; type: 'event'; x: number; label: string; sub?: string; align?: 'left' | 'right' }
  | { id: string; type: 'point'; series: string; x: number; label: string; sub?: string; dx?: number; dy?: number; tone?: 'weak' | 'fall' | 'rise' | 'ink' }
  | { id: string; type: 'threshold'; y: number; label: string; tone?: 'weak' | 'ink' }
  | { id: string; type: 'band'; x0: number; x1: number; label?: string };

export interface ChartMetrics {
  axis: number; // axis font px
  label: number; // annotation/end label font px
  stroke: number; // series stroke px
}

export interface LineChartOpts {
  width: number;
  height: number;
  x: string[]; // category labels, one per value
  xEvery?: number; // label every nth tick
  series: Series[];
  y?: { min?: number; max?: number; zero?: boolean; ticks?: number; format?: (v: number) => string; label?: string; invert?: boolean };
  annotations?: Annotation[];
  metrics: ChartMetrics;
  pad?: { top?: number; right?: number; bottom?: number; left?: number };
  /** Hide y tick labels (small multiples where the panel label carries the unit). */
  yLabels?: boolean;
  xLabels?: boolean;
  gridlines?: boolean;
  /** Label positions for missing runs. */
  missingLabel?: string;
}

export interface SeriesParts {
  group: SVGGElement;
  line?: SVGPathElement;
  dots: SVGCircleElement[];
  end?: SVGGElement;
}

export interface LineChart {
  svg: SVGSVGElement;
  grid: SVGGElement;
  axes: SVGGElement;
  series: Record<string, SeriesParts>;
  annotations: Record<string, SVGGElement>;
  xPos: (i: number) => number;
  yPos: (v: number) => number;
  plot: { x: number; y: number; w: number; h: number };
}

let measureCtx: CanvasRenderingContext2D | null = null;
export function measure(text: string, font: string) {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  measureCtx!.font = font;
  return measureCtx!.measureText(text).width;
}
const MONO = (px: number, w = 400) => `${w} ${px}px "Geist Mono", ui-monospace, monospace`;

export function niceTicks(min: number, max: number, count = 4): number[] {
  const span = max - min || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((st) => span / st <= count) ?? 10 * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

const colorVar = (c: SeriesColor = 'series-1') =>
  c.startsWith('series') ? `var(--${c})` : c === 'flat' ? 'var(--flat)' : `var(--${{ rise: 'emerald', fall: 'rose', weak: 'amber' }[c as 'rise' | 'fall' | 'weak']})`;

export function lineChart(o: LineChartOpts): LineChart {
  const m = o.metrics;
  const all = o.series.flatMap((sr) => sr.values.filter((v): v is number => v !== null));
  let yMin = o.y?.min ?? Math.min(...all);
  let yMax = o.y?.max ?? Math.max(...all);
  if (o.y?.zero) yMin = Math.min(0, yMin);
  let ticks = niceTicks(yMin, yMax, o.y?.ticks ?? 4);
  if (o.y?.min === undefined) yMin = ticks[0];
  if (o.y?.max === undefined) yMax = ticks[ticks.length - 1];
  // A fixed domain keeps only the ticks inside it
  ticks = ticks.filter((v) => v >= yMin - 1e-9 && v <= yMax + 1e-9);
  const fmtY = o.y?.format ?? ((v: number) => `${v}`);
  const showY = o.yLabels !== false;
  const showX = o.xLabels !== false;

  const yLabelW = showY ? Math.max(...ticks.map((t) => measure(fmtY(t), MONO(m.axis)))) + m.axis * 0.8 : 0;
  const endW = Math.max(
    0,
    ...o.series.filter((sr) => sr.label && sr.endLabel !== false).map((sr) => measure(`${sr.label}${sr.endValue ? `  ${sr.endValue}` : ''}`, MONO(m.label, 500)) + m.label * 1.1),
  );
  const pad = {
    top: o.pad?.top ?? m.label * 1.2,
    right: o.pad?.right ?? endW,
    bottom: o.pad?.bottom ?? (showX ? m.axis * 2.2 : m.axis * 0.6),
    left: o.pad?.left ?? yLabelW,
  };
  const plot = { x: pad.left, y: pad.top, w: o.width - pad.left - pad.right, h: o.height - pad.top - pad.bottom };
  const n = o.x.length;
  const xPos = (i: number) => plot.x + (n === 1 ? plot.w / 2 : (i / (n - 1)) * plot.w);
  const yFrac = (v: number) => (v - yMin) / (yMax - yMin || 1);
  // invert: smaller is better and sits on top (ranking positions)
  const yPos = (v: number) => (o.y?.invert ? plot.y + yFrac(v) * plot.h : plot.y + plot.h - yFrac(v) * plot.h);

  const svg = s('svg', { class: 'vp-chart', width: o.width, height: o.height, viewBox: `0 0 ${o.width} ${o.height}`, role: 'img' });

  // Gridlines and y labels
  const grid = s('g', { class: 'vp-chart__grid' });
  if (o.gridlines !== false) {
    for (const t of ticks) {
      const y = yPos(t);
      grid.append(s('line', { x1: plot.x, x2: plot.x + plot.w, y1: y, y2: y, class: t === 0 || t === yMin ? 'is-base' : '' }));
      if (showY) grid.append(s('text', { x: plot.x - m.axis * 0.8, y, 'text-anchor': 'end', 'dominant-baseline': 'middle', 'font-size': m.axis }, fmtY(t)));
    }
  }
  if (o.y?.label && showY) grid.append(s('text', { x: 0, y: plot.y - m.axis * 1.1, 'font-size': m.axis, class: 'vp-chart__ylabel' }, o.y.label));
  svg.append(grid);

  // X axis
  const axes = s('g', { class: 'vp-chart__axes' });
  if (showX) {
    const every = o.xEvery ?? Math.max(1, Math.ceil(n / 8));
    o.x.forEach((lbl, i) => {
      if (i % every !== 0 && i !== n - 1) return;
      const anchor = 'middle';
      axes.append(s('text', { x: xPos(i), y: plot.y + plot.h + m.axis * 1.6, 'text-anchor': anchor, 'font-size': m.axis }, lbl));
    });
  }
  svg.append(axes);

  // Annotation layers sit under the series except point callouts
  const annotations: Record<string, SVGGElement> = {};
  const under = s('g', { class: 'vp-chart__annot-under' });
  const over = s('g', { class: 'vp-chart__annot-over' });
  svg.append(under);

  // Series
  const series: Record<string, SeriesParts> = {};
  const seriesLayer = s('g', { class: 'vp-chart__series' });
  for (const sr of o.series) {
    const g = s('g', { class: 'vp-series', 'data-style': sr.style, 'data-id': sr.id, style: { '--c': colorVar(sr.color) } });
    const parts: SeriesParts = { group: g, dots: [] };
    if (sr.style !== 'observed') {
      let d = '';
      let pen = false;
      sr.values.forEach((v, i) => {
        if (v === null) {
          pen = false;
          return;
        }
        d += `${pen ? 'L' : 'M'}${xPos(i).toFixed(2)},${yPos(v).toFixed(2)}`;
        pen = true;
      });
      const path = s('path', { d, 'stroke-width': m.stroke, ...(sr.style === 'estimated' ? { 'stroke-dasharray': `${m.stroke * 2.6} ${m.stroke * 2.2}` } : {}) });
      g.append(path);
      parts.line = path;
      // Missing runs get a quiet bracket so a gap never reads as zero
      if (o.missingLabel !== undefined) {
        let i = 0;
        while (i < n) {
          if (sr.values[i] === null) {
            const start = i;
            while (i < n && sr.values[i] === null) i++;
            const x0 = xPos(Math.max(0, start - 1)), x1 = xPos(Math.min(n - 1, i));
            const yb = plot.y + plot.h - m.axis * 0.4;
            g.append(s('path', { class: 'vp-missing', d: `M${x0},${yb} V${yb + 6} H${x1} V${yb}`, 'stroke-width': 1 }));
            g.append(s('text', { class: 'vp-missing-label', x: (x0 + x1) / 2, y: yb - m.axis * 0.5, 'text-anchor': 'middle', 'font-size': m.axis * 0.9 }, o.missingLabel || 'No data'));
          } else i++;
        }
      }
    }
    if (sr.style === 'observed') {
      if (o.missingLabel !== undefined) {
        const firstSeen = sr.values.findIndex((v) => v !== null);
        if (firstSeen > 0) {
          const x0 = xPos(0), x1 = xPos(firstSeen - 0.5);
          const yb = plot.y + plot.h / 2;
          g.append(s('path', { class: 'vp-missing', d: `M${x0},${yb - 5} V${yb} H${x1} V${yb - 5}`, 'stroke-width': 1 }));
          g.append(s('text', { class: 'vp-missing-label', x: (x0 + x1) / 2, y: yb - m.axis * 0.7, 'text-anchor': 'middle', 'font-size': m.axis * 0.9 }, o.missingLabel || 'No data'));
        }
      }
      sr.values.forEach((v, i) => {
        if (v === null) return;
        const c = s('circle', { cx: xPos(i), cy: yPos(v), r: m.stroke * 1.7, class: 'vp-dot' });
        g.append(c);
        parts.dots.push(c);
      });
    }
    if (sr.label && sr.endLabel !== false) {
      let li = sr.values.length - 1;
      while (li > 0 && sr.values[li] === null) li--;
      const v = sr.values[li] as number;
      const end = s(
        'g',
        { class: 'vp-endlabel', transform: `translate(${xPos(li) + m.label * 0.7}, ${yPos(v)})` },
        s('text', { 'dominant-baseline': 'middle', 'font-size': m.label }, s('tspan', { class: 'vp-endlabel__name' }, sr.label), sr.endValue ? s('tspan', { class: 'vp-endlabel__val', dx: m.label * 0.6 }, sr.endValue) : null),
      );
      end.dataset.y = String(yPos(v));
      g.append(end);
      parts.end = end;
    }
    series[sr.id] = parts;
    seriesLayer.append(g);
  }
  svg.append(seriesLayer);
  dodgeEndLabels(Object.values(series), m.label * 1.25);

  for (const a of o.annotations ?? []) {
    const g = s('g', { class: 'vp-annot', 'data-type': a.type, 'data-id': a.id });
    if (a.type === 'event') {
      const x = xPos(a.x);
      const right = (a.align ?? (a.x > n * 0.6 ? 'left' : 'right')) === 'right';
      g.append(s('line', { x1: x, x2: x, y1: plot.y - m.label * 0.2, y2: plot.y + plot.h, 'stroke-width': 1.25 }));
      g.append(s('rect', { x: x - m.stroke * 1.3, y: plot.y - m.label * 0.2 - m.stroke * 1.3, width: m.stroke * 2.6, height: m.stroke * 2.6, class: 'vp-annot__node' }));
      const tx = right ? x + m.label * 0.6 : x - m.label * 0.6;
      g.append(s('text', { x: tx, y: plot.y + m.label * 0.55, 'text-anchor': right ? 'start' : 'end', 'font-size': m.label, class: 'vp-annot__label' }, a.label));
      if (a.sub) g.append(s('text', { x: tx, y: plot.y + m.label * 1.85, 'text-anchor': right ? 'start' : 'end', 'font-size': m.label * 0.92, class: 'vp-annot__sub' }, a.sub));
      under.append(g);
    } else if (a.type === 'threshold') {
      const y = yPos(a.y);
      g.dataset.tone = a.tone ?? 'ink';
      g.append(s('line', { x1: plot.x, x2: plot.x + plot.w, y1: y, y2: y, 'stroke-width': 1.5, 'stroke-dasharray': `${m.stroke * 1.5} ${m.stroke * 1.5}` }));
      g.append(s('text', { x: plot.x + m.axis * 0.4, y: y - m.axis * 0.6, 'font-size': m.axis, class: 'vp-annot__label' }, a.label));
      under.append(g);
    } else if (a.type === 'band') {
      const x0 = xPos(a.x0), x1 = xPos(a.x1);
      g.append(s('rect', { x: x0, y: plot.y, width: x1 - x0, height: plot.h, class: 'vp-annot__band' }));
      if (a.label) g.append(s('text', { x: x0 + m.axis * 0.5, y: plot.y + plot.h - m.axis * 0.7, 'font-size': m.axis, class: 'vp-annot__bandlabel' }, a.label));
      under.prepend(g);
    } else if (a.type === 'point') {
      const sr = o.series.find((x) => x.id === a.series)!;
      const v = sr.values[a.x] as number;
      const cx = xPos(a.x), cy = yPos(v);
      g.dataset.tone = a.tone ?? 'weak';
      const dx = a.dx ?? -m.label * 1.2, dy = a.dy ?? -m.label * 2.6;
      g.append(s('path', { d: `M${cx},${cy} L${cx + dx * 0.15},${cy + dy * 0.85} L${cx + dx},${cy + dy * 0.85}`, class: 'vp-annot__leader', 'stroke-width': 1.25 }));
      g.append(s('circle', { cx, cy, r: m.stroke * 2.6, class: 'vp-annot__ring', 'stroke-width': m.stroke * 0.8 }));
      g.append(s('circle', { cx, cy, r: m.stroke * 1.4, class: 'vp-annot__pt' }));
      const anchor = dx < 0 ? 'end' : 'start';
      const tx = cx + dx + (dx < 0 ? -m.label * 0.4 : m.label * 0.4);
      g.append(s('text', { x: tx, y: cy + dy * 0.85, 'text-anchor': anchor, 'dominant-baseline': 'middle', 'font-size': m.label, class: 'vp-annot__label' }, a.label));
      if (a.sub) g.append(s('text', { x: tx, y: cy + dy * 0.85 + m.label * 1.3, 'text-anchor': anchor, 'dominant-baseline': 'middle', 'font-size': m.label * 0.92, class: 'vp-annot__sub' }, a.sub));
      over.append(g);
    }
    annotations[a.id] = g;
  }
  svg.append(over);

  return { svg, grid, axes, series, annotations, xPos, yPos, plot };
}

/** Push overlapping end labels apart vertically, keeping their order. */
function dodgeEndLabels(parts: SeriesParts[], gap: number) {
  const ends = parts.map((p) => p.end).filter((e): e is SVGGElement => !!e);
  const items = ends.map((e) => ({ e, y: Number(e.dataset.y) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < items.length; i++) if (items[i].y - items[i - 1].y < gap) items[i].y = items[i - 1].y + gap;
  for (const it of items) {
    const tr = it.e.getAttribute('transform')!.replace(/,\s*[-\d.]+\)$/, `, ${it.y})`);
    it.e.setAttribute('transform', tr);
  }
}

/** A text equivalent for any chart, for screen readers and the article fallback. */
export function chartTable(caption: string, x: string[], series: Series[], fmt: (v: number) => string = String) {
  return h(
    'table',
    { class: 'vp-sr-table' },
    h('caption', null, caption),
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Period'), series.map((sr) => h('th', { scope: 'col' }, sr.label ?? sr.id)))),
    h(
      'tbody',
      null,
      x.map((lbl, i) => h('tr', null, h('th', { scope: 'row' }, lbl), series.map((sr) => h('td', null, sr.values[i] === null ? 'No data' : fmt(sr.values[i] as number))))),
    ),
  );
}
