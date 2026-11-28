/**
 * Signal lanes: several signals for one subject, stacked on one shared time
 * axis. The relationship is shown by alignment in time (a change in one lane
 * lining up with a change in another), not by lines drawn between logos.
 *
 * Each lane keeps its own scale (they measure different things), says what
 * kind of number it is, and carries a short reading beside it. A marker can
 * run through every lane to show the moment they share.
 */
import { h, s } from '../engine/dom';
import type { SourceKind } from '../authoring/schema';
import { SOURCE_KIND } from '../authoring/schema';
import { lineChart, type ChartMetrics, type LineChart, type SeriesColor } from './chart';
import { delta, type Dir, type Tone } from './chrome';
import { measure } from './chart';

export interface Lane {
  id: string;
  name: string;
  kind: SourceKind;
  /** Plain name of the source, e.g. "Search data". Optional: the kind label may be enough. */
  source?: string;
  type: 'line' | 'dots' | 'events';
  values?: (number | null)[];
  events?: { x: number; label: string; major?: boolean }[];
  color?: SeriesColor;
  invert?: boolean;
  yMin?: number;
  yMax?: number;
  figure?: { text: string; tone: Tone; dir?: Dir };
  reading?: string;
}

export interface LanesOpts {
  width: number;
  laneHeight: number;
  x: string[];
  lanes: Lane[];
  metrics: ChartMetrics;
  labelWidth: number;
  readingWidth: number;
  gap: number;
  marker?: { x: number; label: string };
  xEvery?: number;
  /** Compact: name only, with the kind glyph, for small side-by-side use. */
  compact?: boolean;
}

export interface LaneParts {
  row: HTMLElement;
  label: HTMLElement;
  plot: HTMLElement;
  reading: HTMLElement;
  chart?: LineChart;
  marks: SVGGElement;
}

export function signalLanes(o: LanesOpts) {
  const plotW = o.width - o.labelWidth - o.readingWidth - o.gap * 2;
  const endPad = o.metrics.stroke * 4;
  const n = o.x.length;
  const xPos = (i: number) => (n === 1 ? plotW / 2 : (i / (n - 1)) * (plotW - endPad));
  const root = h('div', {
    class: ['vp-lanes', o.compact ? 'vp-lanes--compact' : ''],
    style: { '--lane-label': `${o.labelWidth}px`, '--lane-plot': `${plotW}px`, '--lane-read': `${o.readingWidth}px`, '--lane-gap': `${o.gap}px`, '--lane-h': `${o.laneHeight}px`, '--lane-n': String(o.lanes.length) },
  });
  const lanes: Record<string, LaneParts> = {};
  // The empty instrument: lane rules are drawn once and stay put, so lanes
  // can arrive one at a time without the frame looking unfinished.
  const rules = h('div', { class: 'vp-lanes__rules', 'aria-hidden': 'true' }, o.lanes.map(() => h('i')), h('i'));
  root.append(rules);

  for (const lane of o.lanes) {
    const kindText = lane.source ? `${SOURCE_KIND[lane.kind].label} · ${lane.source}` : SOURCE_KIND[lane.kind].label;
    const label = o.compact
      ? h('div', { class: 'vp-lane__label' }, h('div', { class: 'vp-lane__name', 'data-kind': lane.kind }, h('i', { 'aria-hidden': 'true' }), lane.name))
      : h(
          'div',
          { class: 'vp-lane__label' },
          h('div', { class: 'vp-lane__name' }, lane.name),
          h('div', { class: 'vp-lane__kind', 'data-kind': lane.kind }, h('i', { 'aria-hidden': 'true' }), kindText),
        );
    const plot = h('div', { class: 'vp-lane__plot' });
    let chart: LineChart | undefined;
    const marks = s('g', { class: 'vp-lane__marks' });
    if (lane.type === 'line' || lane.type === 'dots') {
      chart = lineChart({
        width: plotW,
        height: o.laneHeight,
        x: o.x,
        series: [{ id: lane.id, values: lane.values ?? [], style: lane.type === 'dots' ? 'observed' : lane.kind === 'estimated' ? 'estimated' : 'measured', color: lane.color }],
        y: { min: lane.yMin, max: lane.yMax, ticks: 2, invert: lane.invert },
        metrics: o.metrics,
        pad: { left: 0, right: endPad, top: o.laneHeight * 0.16, bottom: o.laneHeight * 0.16 },
        yLabels: false,
        xLabels: false,
        gridlines: false,
        missingLabel: o.compact ? undefined : 'Not tracked yet',
      });
      // A dot on the latest value, where the reading picks up
      const sr = chart.series[lane.id];
      if (lane.type === 'line') {
        const vals = lane.values ?? [];
        let li = vals.length - 1;
        while (li > 0 && vals[li] === null) li--;
        sr.group.append(s('circle', { class: 'vp-lane__end', cx: chart.xPos(li), cy: chart.yPos(vals[li] as number), r: o.metrics.stroke * 1.6 }));
      }
      plot.append(chart.svg);
    } else {
      const svg = s('svg', { class: 'vp-chart vp-lane__events', width: plotW, height: o.laneHeight, viewBox: `0 0 ${plotW} ${o.laneHeight}` });
      const base = o.laneHeight * 0.62;
      svg.append(s('line', { class: 'vp-lane__baseline', x1: 0, x2: plotW - endPad, y1: base, y2: base }));
      for (const ev of lane.events ?? []) {
        const x = xPos(ev.x);
        const g = s('g', { class: ['vp-event', ev.major ? 'is-major' : ''].join(' ') });
        const sz = o.metrics.stroke * (ev.major ? 3.2 : 2.4);
        g.append(s('rect', { x: x - sz / 2, y: base - sz / 2, width: sz, height: sz }));
        g.append(s('text', { x: x + sz, y: base - o.metrics.label * 0.9, 'font-size': o.metrics.label * 0.95 }, ev.label));
        marks.append(g);
      }
      svg.append(marks);
      plot.append(svg);
    }
    const reading = h(
      'div',
      { class: 'vp-lane__reading' },
      lane.figure ? delta(lane.figure.text, lane.figure.tone, lane.figure.dir) : null,
      lane.reading ? h('p', null, lane.reading) : null,
    );
    const row = h('div', { class: 'vp-lane', 'data-lane': lane.id }, label, plot, reading);
    root.append(row);
    lanes[lane.id] = { row, label, plot, reading, chart, marks };
  }

  // Shared time axis
  const axis = h('div', { class: 'vp-lanes__axis' });
  const axSvg = s('svg', { class: 'vp-chart', width: plotW, height: o.metrics.axis * 2, viewBox: `0 0 ${plotW} ${o.metrics.axis * 2}` });
  const labelW = Math.max(...o.x.map((l) => measure(l, `400 ${o.metrics.axis}px "Geist Mono"`)));
  const every = o.xEvery ?? (plotW / Math.max(1, n - 1) < labelW * 1.7 ? 2 : 1);
  o.x.forEach((lbl, i) => {
    if (i % every !== 0) return;
    axSvg.append(s('text', { x: xPos(i), y: o.metrics.axis * 1.3, 'text-anchor': 'middle', 'font-size': o.metrics.axis }, lbl));
  });
  axis.append(h('div'), axSvg, h('div'));
  root.append(axis);

  // Marker through every lane
  let marker: HTMLElement | undefined;
  if (o.marker) {
    marker = h(
      'div',
      { class: 'vp-lanes__marker', style: { left: `${o.labelWidth + o.gap + xPos(o.marker.x)}px` } },
      h('span', { class: 'vp-lanes__marker-label' }, o.marker.label),
    );
    root.append(marker);
  }

  return { root, lanes, axis, marker, xPos, plotW };
}
