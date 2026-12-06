/**
 * EC01 heatmap: entity scores in AI answers beside each site's coverage.
 * Rows are sorted by the gap between AI-answer prevalence and the client's
 * coverage (computed in fixtures/entity-coverage.ts), so the evidence gaps
 * lead. Cell tint is the score itself; the gap column only colours a gap of
 * GAP_FLAG points or more, and always with an arrow.
 */
import { defineComposition, type BuildContext } from '../../engine/types';
import { html, frag } from '../../engine/html';
import { EC, gaps } from '../../fixtures/entity-coverage';

export const GAP_FLAG = 30;

/** Score to tint strength: 0 stays near paper, 100 is the full mark. */
export const tint = (score: number) => Math.round(6 + (score / 100) * 74);

function build(_ctx: BuildContext<unknown>) {
  const d = EC;
  const order = gaps(d);
  const rows = order.map((g) => ({ ...d.entities.find((e) => e.id === g.id)!, gap: g.gap }));
  const cols = [
    { key: 'ai', long: 'In AI answers', short: 'AI' },
    { key: 'client', long: 'Client site', short: 'Client' },
    { key: 'a', long: 'Competitor A', short: 'A' },
    { key: 'b', long: 'Competitor B', short: 'B' },
  ] as const;
  const cell = (v: number, key: string) =>
    html`<span class="hm__c${key === 'client' ? ' is-client' : ''}" style="${`background:color-mix(in oklab, var(--m-blue) ${tint(v)}%, var(--panel))`}"><span class="bx-v">${v}</span></span>`;
  const gapCell = (g: number) =>
    g >= GAP_FLAG
      ? html`<span class="hm__g is-flag"><span class="bx-v" data-tone="fall">↘ ${g}</span></span>`
      : html`<span class="hm__g"><span class="bx-v">${g > 0 ? `+${g}` : g < 0 ? `−${Math.abs(g)}` : '0'}</span></span>`;
  const label = (c: { long: string; short: string }) => html`<span class="hm__long">${c.long}</span><span class="hm__short">${c.short}</span>`;

  const flagged = rows.filter((r) => r.gap >= GAP_FLAG).length;
  const markup = html`<figure class="bx hm" role="img" aria-label="${`Heatmap of ${rows.length} entities. Scores for AI-answer prevalence and for coverage on the client site and two competitor sites, sorted by the gap between AI answers and the client site. ${flagged} entities show a gap of ${GAP_FLAG} points or more: ${rows.filter((r) => r.gap >= GAP_FLAG).map((r) => `${r.name} (${r.ai} against ${r.client})`).join(', ')}. Illustrative example.`}">
  <div class="bx-grid" aria-hidden="true"></div>
  <div class="hm__wrap">
    <div class="hm__frame">
      <span class="bx-ticks" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="br"></i><i class="bl"></i></span>
      <div class="hm__table">
        <div class="hm__group"><span></span><span class="bx-k">Prevalence</span><span class="bx-k hm__span">Website coverage</span><span class="bx-k">Gap</span></div>
        <div class="hm__head"><span class="bx-k">Entity</span>${cols.map((c) => html`<span class="bx-k">${label(c)}</span>`)}<span class="bx-k"><span class="hm__long">AI − client</span><span class="hm__short">Gap</span></span></div>
        ${rows.map(
          (r) => html`<div class="hm__row${r.gap >= GAP_FLAG ? ' is-gap' : ''}"><span class="hm__name">${r.name}</span>${cols.map((c) => cell(r[c.key], c.key))}${gapCell(r.gap)}</div>`,
        )}
      </div>
    </div>
    <div class="hm__key"><span class="bx-k">Score</span><span class="bx-n">0</span><span class="hm__ramp"></span><span class="bx-n">100</span></div>
  </div>
  <div class="bx-foot"><span class="bx-k" data-vp-stamp="illustrative">Illustrative example</span></div>
</figure>`;
  return { root: frag(markup) };
}

export default defineComposition({
  uses: ['entity-heatmap'],
  variants: { article: build, 'article-mobile': build },
});
