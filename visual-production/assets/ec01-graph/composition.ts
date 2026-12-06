/**
 * EC01 association graph. Desktop: the buyer question at the center, the
 * four entities around it, the three brands outside, each line styled by the
 * relationship observed (owned, covered but unassociated, ambiguous, weak).
 * Phone: the same edges as a list per entity, since a radial graph can't hold
 * its labels at 358px. Statuses come from entityStatus() in the fixture.
 */
import { defineComposition, type BuildContext } from '../../engine/types';
import { html, frag, raw } from '../../engine/html';
import { EC, brandName, entityName, entityStatus } from '../../fixtures/entity-coverage';

/** Layout only: where each node sits, in percent of the stage. */
const AT: Record<string, [number, number]> = {
  q: [50, 50],
  'recommended-vs-mentioned': [50, 15],
  'citation-tracking': [21, 50],
  'answer-volatility': [79, 50],
  'competitor-monitoring': [50, 85],
  a: [10, 13],
  b: [90, 87],
  client: [10, 87],
};
const KIND_LABEL: Record<string, string> = {
  owned: 'Competitor-owned',
  unassociated: 'Client covers it, answers don’t link it',
  ambiguous: 'Negative or ambiguous',
  weak: 'Below the ownership line',
};

function alt() {
  const d = EC;
  return `Association graph for the buyer question. ${d.associations
    .map((a) => `${brandName(a.brand)} and ${entityName(a.entity).toLowerCase()}: ${a.answers} of ${d.answers} answers, ${KIND_LABEL[a.kind].toLowerCase()}.`)
    .join(' ')} Illustrative example.`;
}

function statusTag(s: ReturnType<typeof entityStatus>[number]) {
  return s.status === 'owned' ? `Owned by ${brandName(s.owner!)}` : 'Unowned';
}

function desk(_ctx: BuildContext<unknown>) {
  const d = EC;
  const st = entityStatus(d);
  const width = (n: number) => (1 + n / 18).toFixed(2);
  const spokes = st.map((s) => `<line class="ns ag__spoke" x1="${AT.q[0]}" y1="${AT.q[1]}" x2="${AT[s.id][0]}" y2="${AT[s.id][1]}"/>`).join('');
  const edges = d.associations
    .map((a) => {
      const [x1, y1] = AT[a.entity];
      const [x2, y2] = AT[a.brand];
      return `<line class="ns ag__e" data-k="${a.kind}" style="stroke-width:${width(a.answers)}px" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
    })
    .join('');
  const tags = d.associations.map((a) => {
    const [x1, y1] = AT[a.entity];
    const [x2, y2] = AT[a.brand];
    return html`<span class="ag__n" data-k="${a.kind}" style="${`left:${(x1 + x2) / 2}%;top:${(y1 + y2) / 2}%`}">${a.answers}${a.kind === 'ambiguous' ? html`<em>${(a as { wording?: string }).wording ?? ''}</em>` : ''}</span>`;
  });
  const node = (id: string, cls: string, body: unknown) => html`<div class="${`ag__node ${cls}`}" style="${`left:${AT[id][0]}%;top:${AT[id][1]}%`}">${body}</div>`;

  const markup = html`<figure class="bx ag" role="img" aria-label="${alt()}">
  <div class="bx-grid" aria-hidden="true"></div>
  <div class="ag__stage">
    <svg class="bx-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${raw(spokes + edges)}</svg>
    ${tags}
    ${node('q', 'ag__q', html`<span class="bx-ticks" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="br"></i><i class="bl"></i></span><span class="bx-k">Buyer question</span><p>${d.question}</p>`)}
    ${st.map((s) => node(s.id, `ag__ent${s.status === 'unowned' ? ' is-unowned' : ''}`, html`<span class="ag__name">${s.name}</span><span class="bx-k">${statusTag(s)}</span>`))}
    ${(['a', 'b', 'client'] as const).map((b) => node(b, `ag__brand${b === 'client' ? ' is-client' : ''}`, html`<span>${brandName(b)}</span>`))}
  </div>
  <ul class="ag__legend">${(['owned', 'unassociated', 'ambiguous', 'weak'] as const).map((k) => html`<li><i data-k="${k}"></i><span>${KIND_LABEL[k]}</span></li>`)}</ul>
  <div class="bx-foot"><span class="bx-k">Numbers are answers out of ${d.answers}</span><span class="bx-k" data-vp-stamp="illustrative">Illustrative example</span></div>
</figure>`;
  return { root: frag(markup) };
}

function phone(_ctx: BuildContext<unknown>) {
  const d = EC;
  const st = entityStatus(d);
  const markup = html`<figure class="bx ag ag--phone" role="img" aria-label="${alt()}">
  <div class="bx-grid" aria-hidden="true"></div>
  <div class="ag__list">
    <div class="ag__qp"><span class="bx-ticks" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="br"></i><i class="bl"></i></span><span class="bx-k">Buyer question</span><p>${d.question}</p></div>
    ${st.map(
      (s) => html`<div class="ag__card${s.status === 'unowned' ? ' is-unowned' : ''}">
        <p class="ag__ch"><span class="ag__name">${s.name}</span><span class="bx-k">${statusTag(s)}</span></p>
        <ul>${d.associations
          .filter((a) => a.entity === s.id)
          .sort((x, y) => y.answers - x.answers)
          .map((a) => html`<li><i data-k="${a.kind}"></i><span class="ag__b">${brandName(a.brand)}</span><span class="bx-v">${a.answers}</span></li>`)}</ul>
      </div>`,
    )}
  </div>
  <ul class="ag__legend">${(['owned', 'unassociated', 'ambiguous', 'weak'] as const).map((k) => html`<li><i data-k="${k}"></i><span>${KIND_LABEL[k]}</span></li>`)}</ul>
  <div class="bx-foot"><span class="bx-k">Answers out of ${d.answers}</span><span class="bx-k" data-vp-stamp="illustrative">Illustrative</span></div>
</figure>`;
  return { root: frag(markup) };
}

export default defineComposition({
  uses: ['association-graph'],
  variants: { article: desk, 'article-mobile': phone },
});
