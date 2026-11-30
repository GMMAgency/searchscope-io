/**
 * OS04: From search signal to action (phase 1: the annotated chart slide).
 *
 * Each cluster is indexed to its own 8-week baseline, so a single threshold
 * line (+5 pts) applies to every cluster and the rule can be read straight
 * off the chart. The flag is computed by evaluate(), never typed in, and the
 * one-week spike shows the same rule deciding not to act.
 */
import { z } from 'zod';
import { defineComposition, type BuildContext } from '../../engine/types';
import { h } from '../../engine/dom';
import { canvas, title, sourceNote, label } from '../../components/chrome';
import { lineChart, chartTable, type Annotation } from '../../components/chart';

const Cluster = z.object({ id: z.string(), name: z.string(), keywords: z.number().int().positive(), values: z.array(z.number()) });
const Data = z
  .object({
    account: z.string(),
    rival: z.string(),
    metric: z.string(),
    unit: z.string(),
    weeks: z.number().int().min(8),
    rule: z.object({ baselineWeeks: z.number().int().min(2), thresholdPts: z.number().positive(), consecutiveWeeks: z.number().int().min(1) }),
    clusters: z.array(Cluster).min(1).max(5),
  })
  .refine((d) => d.clusters.every((c) => c.values.length === d.weeks), 'every cluster needs one value per week');
type Data = z.infer<typeof Data>;

export interface Evaluated {
  id: string;
  name: string;
  keywords: number;
  baseline: number;
  indexed: number[];
  latest: number;
  latestPts: number;
  /** Index of the week the rule fires, or null. */
  flagWeek: number | null;
  /** Weeks above the threshold that never made a qualifying run. */
  spikes: number[];
}

/** The rule, applied to the data. Deterministic, so a chart can't disagree with its caption. */
export function evaluate(d: Data): Evaluated[] {
  const { baselineWeeks: B, thresholdPts: T, consecutiveWeeks: C } = d.rule;
  return d.clusters.map((c) => {
    const baseline = c.values.slice(0, B).reduce((a, b) => a + b, 0) / B;
    const indexed = c.values.map((v) => Math.round((v - baseline) * 100) / 100);
    const above = indexed.map((v, i) => i >= B && v >= T);
    let flagWeek: number | null = null;
    for (let i = B; i < above.length && flagWeek === null; i++) if (above.slice(i - C + 1, i + 1).length === C && above.slice(i - C + 1, i + 1).every(Boolean)) flagWeek = i;
    const runStart = flagWeek === null ? Infinity : flagWeek - C + 1;
    const spikes = above.map((a, i) => (a && i < runStart ? i : -1)).filter((i) => i >= 0);
    const latest = c.values[c.values.length - 1];
    return { id: c.id, name: c.name, keywords: c.keywords, baseline, indexed, latest, latestPts: latest - baseline, flagWeek, spikes };
  });
}

function slide(ctx: BuildContext<Data>) {
  const d = ctx.data;
  const ev = evaluate(d);
  const flagged = ev.find((c) => c.flagWeek !== null);
  const spiked = ev.find((c) => c !== flagged && c.spikes.length > 0);
  const W = ctx.preset.width;
  const mx = ctx.px('--margin-x');
  const metrics = { axis: ctx.px('--t-axis'), label: ctx.px('--t-note') * 1.08, stroke: ctx.px('--stroke') };
  const { baselineWeeks: B, thresholdPts: T, consecutiveWeeks: C } = d.rule;
  const fmtPts = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : '0');
  const x = Array.from({ length: d.weeks }, (_, i) => ([0, 4, 9, 14, 19].includes(i) ? `Wk ${i + 1}` : ''));

  const colors = ['series-2', 'series-3', 'series-4'] as const;
  const ordered = [...ev].sort((a, b) => (a === flagged ? -1 : b === flagged ? 1 : 0));
  const annotations: Annotation[] = [
    { id: 'baseline', type: 'band', x0: 0, x1: B - 1, label: `${B}-week baseline` },
    { id: 'threshold', type: 'threshold', y: T, label: `Baseline + ${T} pts`, tone: 'weak' },
  ];
  if (flagged) annotations.push({ id: 'flag', type: 'point', series: flagged.id, x: flagged.flagWeek!, label: `Flagged in week ${flagged.flagWeek! + 1}`, sub: `${C} weeks in a row above`, dx: 34, dy: 118, tone: 'weak' });
  if (spiked) annotations.push({ id: 'spike', type: 'point', series: spiked.id, x: spiked.spikes[0], label: '1 week above: no flag', dx: -30, dy: -64, tone: 'ink' });

  const chart = lineChart({
    width: W - mx * 2,
    height: 500,
    x,
    xEvery: 1,
    series: ordered.map((c, i) => ({
      id: c.id,
      label: c.name.split(' ').slice(0, 2).join(' '),
      endValue: fmtPts(Math.round(c.latestPts * 10) / 10),
      values: c.indexed,
      style: 'third-party',
      color: colors[i] ?? 'series-5',
    })),
    y: { min: -2, max: 10, ticks: 3, format: fmtPts, label: 'Points above each cluster’s baseline' },
    annotations,
    metrics,
    pad: { top: 56 },
  });

  const headline = flagged
    ? `${d.rival} gained ${Math.round(flagged.latestPts)} points on ${flagged.name.toLowerCase()}, and the gain held.`
    : `No cluster met the rule this period.`;

  const cv = canvas({ asset: ctx.asset, left: 'Signal to action', right: 'Competitor momentum' });
  const ruleText = `Flag a cluster when ${d.rival} stays ${T}+ points above its ${B}-week baseline for ${C} weeks in a row.`;
  const totalKw = d.clusters.reduce((a, c) => a + c.keywords, 0);
  cv.body.append(
    h(
      'div',
      { class: 'os04-slide' },
      title(headline),
      h('figure', { class: 'os04-chart' }, chart.svg, chartTable(`${d.rival} visibility, points above baseline`, x.map((_, i) => `Week ${i + 1}`), ordered.map((c) => ({ id: c.id, label: c.name, values: c.indexed, style: 'third-party' as const })), fmtPts)),
      h('div', { class: 'os04-rule' }, label('The rule'), h('p', null, ruleText)),
      sourceNote([{ label: `${d.rival} visibility on ${totalKw} tracked keywords`, kind: 'third-party', period: `${d.weeks} example weeks` }]),
    ),
  );
  return { root: cv.root };
}

export default defineComposition<Data>({
  dataSchema: Data,
  uses: ['annotated-trend', 'rule-note'],
  variants: { 'social-portrait': slide },
});
