/**
 * OS01-04: The evidence stays with the work (site idiom).
 * The about page's working-model rule: dated stages on one ink line, mono
 * arrows between them, and the loop back. The same evidence reference sits
 * at every stage; the brief is the one framed object.
 */
import { defineComposition, type BuildContext } from '../../engine/types';
import { html, frag } from '../../engine/html';
import { OC, figures } from '../../fixtures/office-cleaning';

function build(_ctx: BuildContext<unknown>) {
  const d = OC;
  const f = figures();
  const w = d.work;
  const stages = [
    { date: w.observed, h: 'Observation', p: `Clicks ↘ ${Math.abs(f.clicksPct)}%, position steady` },
    { date: w.decided, h: 'Decision', p: 'Fix internal links first' },
    { date: w.briefed, h: 'Brief', p: 'Office cleaning page: links, sectors, questions', focal: true },
    { date: w.review, h: 'Review', p: `Clicks ${f.reviewPct > 0 ? '+' : ''}${f.reviewPct}% vs the 4 weeks before. Not proof of cause.` },
  ];

  const markup = html`<figure class="bx th2" role="img" aria-label="${`One evidence reference, ${w.ref}, stays with the work across four dated stages: an observation on ${w.observed} that clicks fell ${Math.abs(f.clicksPct)}% while position held, a decision on ${w.decided} to fix internal links first, a brief on ${w.briefed}, and a review on ${w.review} comparing the four weeks before and after the change. The review loops back to the original evidence. Illustrative example.`}">
  <div class="bx-grid" aria-hidden="true"></div>
  <ol class="th2__flow">${stages.map(
    (s) => html`<li class="${s.focal ? 'is-focal' : ''}">
      <span class="bx-n">${s.date}</span>
      ${s.focal
        ? html`<div class="th2__brief"><span class="bx-ticks" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="br"></i><i class="bl"></i></span><div class="bx-out"><p class="bx-k">${s.h} · ${w.task}</p><p class="th2__h">${w.briefTitle}</p><p class="th2__ref"><span class="th2__chip">${w.ref}</span></p></div></div>`
        : html`<h3 class="th2__h">${s.h}</h3><p class="th2__p">${s.p}</p><p class="th2__ref"><span class="th2__chip">${w.ref}</span></p>`}
    </li>`,
  )}</ol>
  <div class="th2__loop"><span>The review opens ${w.ref}</span></div>
  <div class="bx-foot"><span class="bx-k">Illustrative example</span></div>
</figure>`;
  return { root: frag(markup) };
}

export default defineComposition({
  uses: ['evidence-thread'],
  variants: { article: build, 'article-mobile': build },
});
