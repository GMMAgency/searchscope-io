/**
 * OS01: Search is evolving.
 *
 * The idea: one commercial topic, read across six kinds of signal stacked on
 * one shared timeline. The relationship shows up as alignment in time (the
 * 12 Aug marker running through every lane), not as lines between logos.
 * Then the signals are read together into a finding a person acts on, and
 * the same topic is followed round the operating cycle.
 *
 * All on-screen figures come from derive(), which computes them from
 * data.json. Copy never hard-codes a number.
 */
import { z } from 'zod';
import { defineComposition, type BuildContext } from '../../engine/types';
import { Timeline } from '../../engine/timeline';
import { sequence } from '../../engine/sequence';
import { h, s } from '../../engine/dom';
import { canvas, eyebrow, title, titleCard, endCard, status } from '../../components/chrome';
import { wordmark } from '../../components/brand';
import { signalLanes, type Lane } from '../../components/lanes';
import { findingCard } from '../../components/cards';
import { workflowStep } from '../../components/nodes';

const num = z.number();
const Data = z.object({
  account: z.string(),
  topic: z.string(),
  months: z.array(z.string()).length(12),
  baselineIndex: z.number().int().min(0).max(10),
  change: z.object({ x: num, date: z.string(), label: z.string(), detail: z.string() }),
  rival: z.string(),
  keywords: z.array(z.object({ query: z.string(), position: num, page: z.string() })).min(2).max(6),
  series: z.object({
    clicks: z.array(num).length(12),
    position: z.array(num).length(12),
    demand: z.array(num).length(12),
    rivalVisibility: z.array(num).length(12),
    aiCitations: z.array(num.nullable()).length(12),
  }),
  aiPrompts: z.number().int().positive(),
  events: z.array(z.object({ x: num, label: z.string(), major: z.boolean().optional() })),
});
type Data = z.infer<typeof Data>;

const LONG: Record<string, string> = { Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', May: 'May', Jun: 'June', Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December' };

/** Every figure the viewer reads, computed from the data. */
export function derive(d: Data) {
  const b = d.baselineIndex;
  const last = d.months.length - 1;
  const sr = d.series;
  const change = (from: number, to: number) => (to - from) / from;
  const aiFrom = sr.aiCitations[b];
  const aiTo = sr.aiCitations[last];
  if (aiFrom === null || aiTo === null) throw new Error('aiCitations needs values at the baseline and the latest month');
  return {
    since: LONG[d.months[b]] ?? d.months[b],
    clicksPct: Math.round(Math.abs(change(sr.clicks[b], sr.clicks[last])) * 100),
    clicksFell: sr.clicks[last] < sr.clicks[b],
    demandPct: Math.round(change(sr.demand[b], sr.demand[last]) * 100),
    rivalPts: (sr.rivalVisibility[last] - sr.rivalVisibility[b]).toFixed(1),
    posFrom: sr.position[b].toFixed(1),
    posTo: sr.position[last].toFixed(1),
    aiFrom,
    aiTo,
    aiOf: d.aiPrompts,
    changeDateLong: d.change.date.replace(/(\d+)[ \u00a0](\w+)/, (_, dd, mm) => `${dd}\u00a0${LONG[mm] ?? mm}`),
  };
}
type Figures = ReturnType<typeof derive>;

/** The six lanes. Same order, colours and ids in every scene and variant. */
export function lanesFor(d: Data, f: Figures, readings = true): Lane[] {
  // Lane scales: each lane is its own small multiple with no y-axis, so the
  // scale starts at 60% of the lane's lowest value (not zero) to make a change
  // visible. The exact change is always printed beside the lane.
  const span = (vals: number[], pad = 1.04) => ({ yMin: Math.floor(Math.min(...vals) * 0.6), yMax: Math.max(...vals) * pad });
  const lanes: Lane[] = [
    { id: 'clicks', name: 'Clicks', kind: 'measured', source: 'Search data', type: 'line', values: d.series.clicks, color: 'series-1', ...span(d.series.clicks), figure: { text: `${f.clicksPct}% since ${f.since}`, tone: 'fall' }, reading: 'Clicks to the topic’s pages.' },
    { id: 'position', name: 'Avg position', kind: 'measured', source: 'Search data', type: 'line', values: d.series.position, color: 'series-3', invert: true, yMin: 1, yMax: 10, figure: { text: `${f.posFrom} to ${f.posTo}`, tone: 'flat' }, reading: 'Rankings barely moved.' },
    { id: 'demand', name: 'Demand', kind: 'estimated', source: 'Volume', type: 'line', values: d.series.demand, color: 'series-3', ...span(d.series.demand), figure: { text: `${f.demandPct}% since ${f.since}`, tone: 'rise' }, reading: 'The market didn’t shrink.' },
    { id: 'rival', name: d.rival, kind: 'third-party', type: 'line', values: d.series.rivalVisibility, color: 'series-2', ...span(d.series.rivalVisibility, 1.08), figure: { text: `${f.rivalPts} pts since ${f.since}`, tone: 'weak', dir: 'up' }, reading: 'Share of visibility, same weeks.' },
    { id: 'site', name: 'Site changes', kind: 'crawl', type: 'events', events: d.events, figure: { text: d.change.date, tone: 'flat' }, reading: `${d.change.detail}.` },
    { id: 'ai', name: 'AI answers', kind: 'observed', source: `${d.aiPrompts} prompts`, type: 'dots', values: d.series.aiCitations, color: 'series-1', yMin: 0, yMax: d.aiPrompts, figure: { text: `cited in ${f.aiTo} of ${f.aiOf}`, tone: 'fall' }, reading: `Down from ${f.aiFrom} in ${f.since}.` },
  ];
  return readings ? lanes : lanes.map((l) => ({ ...l, figure: undefined, reading: undefined }));
}

const SCENES: [string, number][] = [
  ['title', 3],
  ['old-view', 5.5],
  ['clicks', 6],
  ['demand', 4.5],
  ['rival', 4.5],
  ['site', 6],
  ['ai', 5.5],
  ['read', 11],
  ['cycle', 10],
  ['end', 4.5],
];

function film(ctx: BuildContext<Data>) {
  const d = { ...ctx.data, change: { ...ctx.data.change, date: ctx.data.change.date.replace(' ', '\u00a0') } };
  const f = derive(d);
  const W = ctx.preset.width;
  const mx = ctx.px('--margin-x');
  const metrics = { axis: ctx.px('--t-axis'), label: ctx.px('--t-note'), stroke: ctx.px('--stroke') };
  const innerW = W - mx * 2;

  const tl = new Timeline();
  const T = sequence(tl, ctx as BuildContext<unknown>, SCENES);
  const root = h('div', { class: 'os01' });

  /* Title card */
  const tc = titleCard({ eyebrow: 'Search operations · Part 1', title: 'Search is evolving.', sub: 'Search operations should evolve with it.' });
  tl.window(tc.root, 0, T.title.end);
  tl.enter(tc.block, 0.3, { rise: 14 });
  root.append(tc.root);

  /* Working canvas for the body scenes, one mode held throughout */
  const cv = canvas({
    asset: ctx.asset,
    footerLeft: h('span', { class: 'vp-context' }, `${d.topic} · ${d.account} (fictional)`),
    footerRight: wordmark(),
  });
  tl.window(cv.root, T['old-view'].start, T.end.start);
  root.append(cv.root);
  const body = cv.body;

  const heading = (id: string, eb: string, text: string) => {
    const el = h('div', { class: 'os01-head' }, eyebrow(eb), title(text));
    body.append(el);
    tl.window(el, T[id].start, T[id].end);
    tl.enter(el, T[id].at(0.15), { rise: 8 });
    return el;
  };

  /* 01 The old view: keywords, positions, pages */
  heading('old-view', '01 · The old view', 'For years, search work meant keywords, positions and pages.');
  const head = h('tr', null, h('th', { scope: 'col' }, 'Keyword'), h('th', { scope: 'col', class: 'pos' }, 'Position'), h('th', { scope: 'col' }, 'Page'));
  const rows = d.keywords.map((k) =>
    h('tr', null, h('td', null, k.query), h('td', { class: 'pos' }, String(k.position)), h('td', { class: 'page' }, k.page)),
  );
  const kw = h('div', { class: 'os01-kw-wrap' }, h('table', { class: 'os01-kw' }, h('thead', null, head), h('tbody', null, rows)));
  body.append(kw);
  tl.window(kw, T['old-view'].start, T['old-view'].end);
  tl.enter(head, T['old-view'].at(0.7), { rise: 0 });
  rows.forEach((r, i) => tl.enter(r, T['old-view'].at(0.9 + i * 0.2), { rise: 8 }));

  /* 02 to 06 The lanes, one signal at a time */
  const L = signalLanes({
    width: innerW,
    laneHeight: 100,
    x: d.months,
    lanes: lanesFor(d, f),
    metrics,
    labelWidth: 300,
    readingWidth: 430,
    gap: 44,
    marker: { x: d.change.x, label: `${d.change.date} · ${d.change.label}` },
  });
  const lanesWrap = h('div', { class: 'os01-lanes' }, L.root);
  body.append(lanesWrap);
  tl.window(lanesWrap, T.clicks.start, T.read.start);

  const enterLane = (id: string, at: number) => {
    const p = L.lanes[id];
    tl.enter(p.row, at, { rise: 8 });
    tl.reveal(p.chart ? p.chart.series[id].group : p.marks, at + 0.35);
    tl.enter(p.reading, at + 1.0, { rise: 6 });
  };
  const dim = (ids: string[], at: number, level = 0.38) => ids.forEach((id) => tl.to(L.lanes[id].row, { opacity: level }, at, { dur: 0.28 }));

  heading('clicks', '02 · Search data', `Then clicks fall ${f.clicksPct}% while the positions hold.`);
  tl.enter(L.axis, T.clicks.at(0.3), { rise: 0 });
  enterLane('clicks', T.clicks.at(0.45));
  enterLane('position', T.clicks.at(1.55));

  heading('demand', '03 · Market demand', 'Is it the market? Demand went up.');
  dim(['clicks', 'position'], T.demand.at(0.2));
  enterLane('demand', T.demand.at(0.4));

  heading('rival', '04 · Competitors', `${d.rival} gained visibility in the same weeks.`);
  dim(['demand'], T.rival.at(0.2));
  enterLane('rival', T.rival.at(0.4));

  heading('site', '05 · Site changes', `On ${f.changeDateLong}, the category template changed.`);
  dim(['rival'], T.site.at(0.2));
  enterLane('site', T.site.at(0.4));
  tl.to(L.marker!, { opacity: [0, 1], revealY: [0, 1] }, T.site.at(1.7));
  dim(['clicks', 'position', 'demand', 'rival'], T.site.at(2.5), 1);

  heading('ai', '06 · AI answers', 'Sampled AI answers cite the site less often too.');
  dim(['clicks', 'position', 'demand', 'rival', 'site'], T.ai.at(0.2));
  enterLane('ai', T.ai.at(0.4));
  dim(['clicks', 'position', 'demand', 'rival', 'site'], T.ai.at(2.3), 1);

  /* 07 Read together: the same lanes, compact, beside the finding */
  heading('read', '07 · Read together', 'Read together, they show where to look first.');
  const compact = signalLanes({
    width: 860,
    laneHeight: 82,
    x: d.months,
    lanes: lanesFor(d, f, false),
    metrics,
    labelWidth: 250,
    readingWidth: 0,
    compact: true,
    gap: 26,
    marker: { x: d.change.x, label: d.change.date },
  });
  const compactWrap = h('div', { class: 'os01-read-lanes' }, compact.root);
  const card = findingCard({
    subject: d.topic,
    headline: `Clicks fell ${f.clicksPct}% after ${d.change.date} while positions held.`,
    evidence: [
      { text: `Template changed ${d.change.date}`, kind: 'crawl' },
      { text: `${d.rival} visibility`, kind: 'third-party', figure: { text: `${f.rivalPts} pts`, tone: 'weak', dir: 'up' } },
      { text: 'AI answers citing us', kind: 'observed', figure: { text: `${f.aiTo} of ${f.aiOf}`, tone: 'fall' } },
    ],
    limits: 'Where to look, not the cause.',
    next: 'Check our template change first.',
  });
  const review = workflowStep({ n: 1, type: 'human-review', title: 'A strategist checks the evidence and decides what to do.' });
  const right = h('div', { class: 'os01-read-card' }, card, review);
  body.append(compactWrap, right);
  tl.window(compactWrap, T.read.start, T.read.end);
  tl.window(right, T.read.start, T.read.end);
  tl.enter(compactWrap, T.read.at(0.3), { rise: 0 });
  tl.enter(card, T.read.at(0.9), { rise: 12 });
  tl.enter(review, T.read.at(3.2), { rise: 8 });

  /* 08 The operating cycle, same topic, honest status on each step */
  heading('cycle', '08 · The operating cycle', 'One topic, followed from signal to action.');
  const stages: { name: string; text: string; claim: 'live' | 'concept' }[] = [
    { name: 'Observe', text: `Clicks fall ${f.clicksPct}% on one topic`, claim: 'live' },
    { name: 'Understand', text: 'Two changes, in the same weeks', claim: 'live' },
    { name: 'Connect', text: 'The task goes to the team’s board', claim: 'concept' },
    { name: 'Act', text: 'Brief the fix in Content Studio', claim: 'live' },
    { name: 'Learn', text: 'Compare clicks after the fix', claim: 'live' },
  ];
  const stageEls = stages.map((st, i) =>
    h(
      'div',
      { class: 'os01-stage', 'data-claim': st.claim },
      h('div', { class: 'os01-stage__n' }, String(i + 1).padStart(2, '0')),
      h('div', { class: 'os01-stage__name' }, st.name),
      h('div', { class: 'os01-stage__text' }, st.text),
      status(st.claim, st.claim === 'live' ? 'Live' : 'Concept'),
    ),
  );
  const cycle = h('div', { class: 'os01-cycle' }, stageEls);
  // The loop back: what was learned feeds the next read
  const gap = 36;
  const colW = (innerW - gap * 4) / 5;
  const cx = (i: number) => colW / 2 + i * (colW + gap);
  const loopY = 44;
  const loopPath = s('path', { d: `M${cx(4)},0 V${loopY} H${cx(0)} V8`, class: 'os01-loop__path' });
  const loopHead = s('path', { d: `M${cx(0) - 8},18 L${cx(0)},6 L${cx(0) + 8},18`, class: 'os01-loop__path' });
  const loopLabel = h('div', { class: 'os01-loop__label', style: { left: `${(cx(0) + cx(4)) / 2}px`, top: `${loopY + 14}px` } }, 'Results feed the next review');
  const loop = h('div', { class: 'os01-loop' }, s('svg', { width: innerW, height: loopY + 4, viewBox: `0 0 ${innerW} ${loopY + 4}`, 'aria-hidden': 'true' }, loopPath, loopHead), loopLabel);
  const cycleWrap = h('div', { class: 'os01-cycle-wrap' }, cycle, loop);
  body.append(cycleWrap);
  tl.window(cycleWrap, T.cycle.start, T.cycle.end);
  stageEls.forEach((el, i) => tl.enter(el, T.cycle.at(0.6 + i * 0.55), { rise: 10 }));
  tl.draw(loopPath, T.cycle.at(3.6));
  tl.enter(loopHead, T.cycle.at(4.1), { rise: 0 });
  tl.enter(loopLabel, T.cycle.at(4.1), { rise: 0 });

  /* End card */
  const ec = endCard({ line: 'The operating system for modern search teams.', cta: 'Apply to the pilot program' });
  tl.window(ec.root, T.end.start, T.end.end);
  tl.enter(ec.mark, T.end.at(0.2), { rise: 0 });
  tl.enter(ec.line, T.end.at(0.45), { rise: 8 });
  tl.enter(ec.cta, T.end.at(0.8), { rise: 0 });
  root.append(ec.root);

  return { root, timeline: tl };
}

export default defineComposition<Data>({
  dataSchema: Data,
  uses: ['title-card', 'keyword-table', 'signal-lanes', 'finding-card', 'human-review', 'operating-cycle', 'end-card'],
  scenes: SCENES.map(([id]) => id),
  variants: {
    'video-landscape': film,
  },
});
