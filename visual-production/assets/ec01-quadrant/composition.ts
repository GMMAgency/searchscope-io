/**
 * EC01 quadrant: website entity coverage (across) against presence in AI
 * answers (up). Positions come from the heatmap's scores; no coordinates are
 * printed (the brief asks for none). Quadrant membership is computed by
 * quadrant() in the fixture, so the chart and the caption can't disagree.
 * Label sides are layout only: they keep neighbors' labels apart.
 */
import { defineComposition, type BuildContext } from '../../engine/types';
import { html, frag } from '../../engine/html';
import { EC, SPLIT, quadrant } from '../../fixtures/entity-coverage';

const SIDE: Record<string, 'l' | 'r' | 't' | 'b'> = { 'citation-tracking': 'b', 'recommended-vs-mentioned': 'l', 'sentiment-scoring': 't' };
const QUADS = [
  { key: 'weak-strong', name: 'Weak coverage, strong AI presence', move: 'Add evidence to the right page' },
  { key: 'strong-strong', name: 'Strong coverage, strong AI presence', move: 'Protect, and check who benefits' },
  { key: 'weak-weak', name: 'Weak coverage, weak AI presence', move: 'Confirm it matters first' },
  { key: 'strong-weak', name: 'Strong coverage, weak AI presence', move: 'Diagnose before writing more' },
] as const;

function build(_ctx: BuildContext<unknown>) {
  const pts = EC.entities.map((e, i) => ({ ...e, n: i + 1, q: quadrant(e).key }));
  const dot = (p: (typeof pts)[number]) =>
    html`<li class="qd__p" data-side="${SIDE[p.id] ?? 'r'}" style="${`left:${p.client}%;bottom:${p.ai}%`}"><i class="qd__dot"><span class="bx-n">${p.n}</span></i><span class="qd__l">${p.name}</span></li>`;
  const inQuad = (k: string) => pts.filter((p) => p.q === k).map((p) => p.name);

  const markup = html`<figure class="bx qd" role="img" aria-label="${`Quadrant chart: website entity coverage across, presence in AI answers up. ${QUADS.map((q) => `${q.name}: ${inQuad(q.key).join(', ') || 'none'}.`).join(' ')} Illustrative example.`}">
  <div class="bx-grid" aria-hidden="true"></div>
  <div class="qd__stage">
    <span class="qd__y bx-k">Presence in AI answers <b>→</b></span>
    <div class="qd__plotwrap">
      <span class="bx-ticks" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="br"></i><i class="bl"></i></span>
      <div class="qd__plot">
        ${QUADS.map((q) => html`<div class="qd__q" data-q="${q.key}"><span class="bx-k">${q.name}</span><span class="qd__move">${q.move}</span></div>`)}
        <i class="qd__split qd__split--v" style="${`left:${SPLIT}%`}"></i>
        <i class="qd__split qd__split--h" style="${`bottom:${SPLIT}%`}"></i>
        <ol class="qd__pts">${pts.map(dot)}</ol>
      </div>
    </div>
    <div class="qd__x"><span class="bx-n">Weak</span><span class="bx-k">Website entity coverage <b>→</b></span><span class="bx-n">Strong</span></div>
    <div class="qd__keylist">${QUADS.map(
      (q) => html`<div class="qd__kq" data-q="${q.key}"><p class="qd__km">${q.move}</p><ol>${pts
        .filter((p) => p.q === q.key)
        .map((p) => html`<li><span class="bx-n">${p.n}</span>${p.name}</li>`)}</ol></div>`,
    )}</div>
  </div>
  <div class="bx-foot"><span class="bx-k" data-vp-stamp="illustrative">Illustrative example</span></div>
</figure>`;
  return { root: frag(markup) };
}

export default defineComposition({
  uses: ['coverage-quadrant'],
  variants: { article: build, 'article-mobile': build },
});
