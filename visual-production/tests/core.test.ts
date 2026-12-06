/**
 * The logic that decides what a viewer reads: computed figures, the flag
 * rule, the timeline's state at a given time, and the honesty checks in the
 * schema. Run with `npm test`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Timeline } from '../engine/timeline';
import { AssetSchema, lintCopy } from '../authoring/schema';
import { derive } from '../assets/os01-search-evolution/composition';
import { evaluate } from '../assets/os04-signal-to-action/composition';
import { figures } from '../fixtures/office-cleaning';
import { lintStyle } from '../authoring/style-lint';

const ROOT = resolve(import.meta.dirname, '..');
const json = (p: string) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));

test('OS01 figures come from the data', () => {
  const f = derive(json('assets/os01-search-evolution/data.json'));
  assert.equal(f.clicksPct, 18);
  assert.equal(f.clicksFell, true);
  assert.equal(f.demandPct, 13);
  assert.equal(f.rivalPts, '6.6');
  assert.equal(f.since, 'July');
  assert.deepEqual([f.aiFrom, f.aiTo, f.aiOf], [6, 2, 10]);
});

test('OS04 rule flags the sustained gain and ignores the one-week spike', () => {
  const ev = evaluate(json('assets/os04-signal-to-action/data.json'));
  const byId = Object.fromEntries(ev.map((c) => [c.id, c]));
  assert.equal(byId['trail-running-shoes'].flagWeek, 14); // week 15
  assert.equal(byId['hiking-boots'].flagWeek, null);
  assert.deepEqual(byId['hiking-boots'].spikes, [10]);
  assert.equal(byId['rain-jackets'].flagWeek, null);
  assert.deepEqual(byId['rain-jackets'].spikes, []);
});

/** A stand-in element: the timeline only writes to .style and reads parentElement. */
const fake = () => ({ style: {} as Record<string, string>, parentElement: null, getAttribute: () => null, textContent: '' }) as unknown as Element;

test('timeline is a pure function of time', () => {
  const tl = new Timeline();
  const a = fake();
  tl.scene('one', 0, 4);
  tl.to(a, { opacity: [0, 1], y: [10, 0] }, 1, { dur: 0.28 });
  tl.to(a, { opacity: 0.3 }, 2, { dur: 0.28 });
  const st = (a as unknown as { style: Record<string, string> }).style;
  tl.seek(0);
  assert.equal(st.opacity, '0');
  assert.equal(st.transform, 'translate(0px, 10px)');
  tl.seek(1.5);
  assert.equal(st.opacity, '1');
  tl.seek(3);
  assert.equal(st.opacity, '0.3');
  // Seeking backwards gives the same answer as seeking forwards
  tl.seek(0.5);
  assert.equal(st.opacity, '0');
  tl.seek(1.5);
  assert.equal(st.opacity, '1');
});

test('timeline windows make hard cuts', () => {
  const tl = new Timeline();
  const a = fake();
  tl.window(a, 1, 2);
  const st = (a as unknown as { style: Record<string, string> }).style;
  tl.seek(0.5);
  assert.equal(st.visibility, 'hidden');
  tl.seek(1.5);
  assert.equal(st.visibility, '');
  tl.seek(2);
  assert.equal(st.visibility, 'hidden');
});

test('timeline lint flags moves over 600ms', () => {
  const tl = new Timeline();
  tl.scene('one', 0, 6);
  tl.to(fake(), { opacity: [0, 1] }, 0, { dur: 1.2 });
  assert.ok(tl.lint().some((l) => l.includes('the limit is 0.6s')));
});

test('schema: sample data must have an illustrative source, and vice versa', () => {
  const base = {
    id: 'x-test',
    title: 'Test',
    purpose: 'A purpose long enough.',
    assetType: 'data-viz',
    claimStatus: 'live',
    variants: [{ preset: 'web-still' }],
    accessibility: { alt: 'An alt text that is long enough.', reducedMotion: 'not-applicable' },
  };
  const bad = AssetSchema.safeParse({ ...base, sampleData: true, sources: [{ label: 'Clicks', kind: 'measured', period: 'monthly' }] });
  assert.equal(bad.success, false);
  const bad2 = AssetSchema.safeParse({ ...base, sampleData: false, sources: [{ label: 'Fictional', kind: 'illustrative', period: 'example' }] });
  assert.equal(bad2.success, false);
  const ok = AssetSchema.safeParse({ ...base, sampleData: true, sources: [{ label: 'Fictional', kind: 'illustrative', period: 'example' }] });
  assert.equal(ok.success, true);
});

test('copy lint catches em dashes and names on the avoid list', () => {
  assert.equal(lintCopy('Clicks fell \u2014 a lot', 'x').length, 1);
  assert.equal(lintCopy('Data from ExampleVendor', 'x', ['examplevendor']).length, 1);
  assert.equal(lintCopy('Data from ExampleVendor', 'x').length, 0);
  assert.equal(lintCopy('Clicks fell, a lot.', 'x').length, 0);
});

test('Article 01 example: every displayed comparison comes from the data', () => {
  const f = figures();
  assert.equal(f.clicksPct, -22);
  assert.equal(f.demandPct, 15);
  assert.equal(f.posFrom, '3.1');
  assert.equal(f.posTo, '3.4');
  assert.equal(f.theirPages, 9);
  assert.equal(f.yourPages, 2);
  assert.equal(f.citedCount, 3);
  // The review compares the 4 weeks either side of the applied change
  assert.deepEqual([f.weeklyBefore, f.weeklyAfter, f.reviewPct], [289, 299, 3]);
});

test('house style: raw colours, blurred shadows and named fonts are caught', () => {
  assert.equal(lintStyle('.a { color: #2563eb; }', 'x').length, 1);
  assert.equal(lintStyle('.a { background: rgba(0, 0, 0, 0.1); }', 'x').length, 1);
  assert.equal(lintStyle('.a { box-shadow: 0 8px 20px -10px var(--ink); }', 'x').length, 1);
  assert.equal(lintStyle(".a { font: 500 12px/1 'Inter', sans-serif; }", 'x').length, 1);
  // tokens, spread rings and inset bars are fine
  assert.equal(lintStyle('.a { color: var(--ink); box-shadow: 0 0 0 2px var(--panel), inset 2px 0 0 var(--ink); font: 500 12px/1 var(--mono); }', 'x').length, 0);
  // comments don't count
  assert.equal(lintStyle('/* was #fff */ .a { color: var(--ink); }', 'x').length, 0);
});

test('EC01 example: the six graphics read one consistent data set', async () => {
  const { EC, gaps, entityStatus, citationTotals, quadrant } = await import('../fixtures/entity-coverage');
  // the article's own table is kept exactly
  const core = EC.entities.filter((e) => e.core).map((e) => [e.name, e.ai, e.client, e.a, e.b]);
  assert.deepEqual(core, [
    ['Citation tracking', 85, 70, 92, 64],
    ['Competitor monitoring', 90, 58, 88, 76],
    ['Answer volatility', 64, 22, 72, 48],
    ['Recommended vs mentioned', 78, 35, 81, 40],
  ]);
  assert.deepEqual(gaps().slice(0, 3).map((g) => [g.name, g.gap]), [['Recommended vs mentioned', 43], ['Answer volatility', 42], ['Competitor monitoring', 32]]);
  // every quadrant has at least one entity
  assert.equal(new Set(EC.entities.map((e) => quadrant(e).key)).size, 4);
  assert.deepEqual(entityStatus().map((s) => [s.id, s.status, s.owner]), [
    ['citation-tracking', 'owned', 'a'],
    ['competitor-monitoring', 'owned', 'b'],
    ['answer-volatility', 'unowned', null],
    ['recommended-vs-mentioned', 'owned', 'a'],
  ]);
  const t = citationTotals();
  const sum = (xs: { n: number }[]) => xs.reduce((a, x) => a + x.n, 0);
  assert.equal(t.total, 212);
  assert.equal(sum(t.byEntity), t.total);
  assert.equal(sum(t.byBrand), t.total);
  assert.equal(t.thirdPartyPct, 57);
  // a brand's site can't be cited in more answers than it has citations
  assert.ok(EC.funnel.client[4] <= t.bySource.find((s) => s.id === 'client-site')!.n);
  // funnel stages 01 to 04 only narrow
  for (const b of ['client', 'a', 'b'] as const) for (let i = 1; i < 4; i++) assert.ok(EC.funnel[b][i] <= EC.funnel[b][i - 1]);
});
