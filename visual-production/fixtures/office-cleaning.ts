/**
 * The Article 01 example, shared by all five graphics so they agree with
 * each other. Every number a reader sees is computed here.
 */
import raw from './office-cleaning.json';

export const OC = raw;
export type OfficeCleaning = typeof raw;

const pct = (from: number, to: number) => Math.round(((to - from) / from) * 100);
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function figures(d: OfficeCleaning = raw) {
  const b = d.months.indexOf(d.baselineMonth);
  const last = d.months.length - 1;
  const w = d.work.weeklyClicks;
  const a = d.work.appliedWeekIndex;
  const before = w.slice(a - 4, a);
  const after = w.slice(a, a + 4);
  return {
    since: d.baselineMonth === 'Jul' ? 'July' : d.baselineMonth,
    clicksFrom: d.search.clicks[b],
    clicksTo: d.search.clicks[last],
    clicksPct: pct(d.search.clicks[b], d.search.clicks[last]),
    posFrom: d.search.position[b].toFixed(1),
    posTo: d.search.position[last].toFixed(1),
    demandPct: pct(d.demand[b], d.demand[last]),
    linksDrop: d.siteChange.linksBefore - d.siteChange.linksAfter,
    theirPages: d.competitor.theirPages.length,
    yourPages: d.competitor.yourPages.length,
    citedCount: d.aiAnswer.cited.length,
    weeklyBefore: Math.round(mean(before)),
    weeklyAfter: Math.round(mean(after)),
    reviewPct: pct(mean(before), mean(after)),
  };
}

export const fmt = (n: number) => n.toLocaleString('en-US');
export const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;
