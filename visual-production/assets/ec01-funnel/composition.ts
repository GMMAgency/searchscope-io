/**
 * EC01 funnel: five stages for three brands in one sampled answer set.
 * Stage 05 (website cited) isn't a subset of 04, so a dashed rule sets it
 * apart. Bar widths and the two readings under the chart come from the
 * fixture's counts; nothing is typed in.
 */
import { defineComposition, type BuildContext } from '../../engine/types';
import { html, frag } from '../../engine/html';
import { EC, brandName } from '../../fixtures/entity-coverage';

const ORDER = ['client', 'a', 'b'] as const;
const SHORT: Record<string, string> = { client: 'Client', a: 'A', b: 'B' };

export function readings(d = EC) {
  const f = d.funnel as unknown as Record<string, number[]>;
  return {
    client: { appeared: f.client[0], recommended: f.client[3], cited: f.client[4] },
    a: { recommended: f.a[3], cited: f.a[4] },
  };
}

function build(_ctx: BuildContext<unknown>) {
  const d = EC;
  const f = d.funnel as unknown as Record<string, number[]>;
  const r = readings(d);
  const bar = (id: string, v: number) =>
    html`<div class="fn__cell" data-b="${id}" style="${`--w:${((v / d.answers) * 100).toFixed(2)}%`}"><span class="fn__tag bx-n">${SHORT[id]}</span><span class="fn__track"><i class="fn__bar"></i></span><span class="bx-v">${v}</span></div>`;

  const markup = html`<figure class="bx fn" role="img" aria-label="${`Funnel for three brands in ${d.answers} sampled answers. ${ORDER.map((id) => `${brandName(id)}: ${d.funnel.stages.map((s, i) => `${s.toLowerCase()} ${f[id][i]}`).join(', ')}.`).join(' ')} Illustrative example.`}">
  <div class="bx-grid" aria-hidden="true"></div>
  <div class="fn__wrap">
    <p class="fn__meta"><span class="bx-k">${d.answers} sampled answers</span><span class="bx-k">${d.engines} AI engines</span><span class="bx-k">${d.weeks} weeks</span></p>
    <div class="fn__frame">
      <span class="bx-ticks" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="br"></i><i class="bl"></i></span>
      <div class="fn__panel">
        <div class="fn__row fn__head"><span></span>${ORDER.map((id) => html`<span class="bx-k" data-b="${id}">${brandName(id)}</span>`)}</div>
        ${d.funnel.stages.map(
          (s, i) => html`${i === 4 ? html`<div class="fn__rule"><span class="bx-k">Counted separately: a citation can support any brand</span></div>` : ''}<div class="fn__row"><p class="fn__stage"><span class="bx-n">${String(i + 1).padStart(2, '0')}</span>${s}</p>${ORDER.map((id) => bar(id, f[id][i]))}</div>`,
        )}
      </div>
    </div>
    <ul class="fn__read">
      <li class="bx-pill"><span class="fn__rl">Client</span><span class="bx-v">cited ${r.client.cited}</span><span class="bx-arrow">·</span><span class="bx-v">recommended ${r.client.recommended}</span></li>
      <li class="bx-pill"><span class="fn__rl">Competitor A</span><span class="bx-v">recommended ${r.a.recommended}</span><span class="bx-arrow">·</span><span class="bx-v">cited ${r.a.cited}</span></li>
    </ul>
  </div>
  <div class="bx-foot"><span class="bx-k" data-vp-stamp="illustrative">Illustrative example</span></div>
</figure>`;
  return { root: frag(markup) };
}

export default defineComposition({
  uses: ['answer-funnel'],
  variants: { article: build, 'article-mobile': build },
});
