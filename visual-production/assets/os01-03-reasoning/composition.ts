/**
 * OS01-03: Where the reasoning gets lost (site idiom).
 * The same ticket twice, same silhouette. On the left its reasoning is blank
 * and the later report can't find it; on the right the reasoning travels
 * with it and the report links back.
 */
import { defineComposition, type BuildContext } from '../../engine/types';
import { html, frag } from '../../engine/html';
import { OC } from '../../fixtures/office-cleaning';

function build(_ctx: BuildContext<unknown>) {
  const d = OC;
  const w = d.work;
  const fields = (kept: boolean) => [
    ['Why', kept ? html`Links fell after the ${d.siteChange.date} navigation change` : null],
    ['Evidence', kept ? html`<span class="rx__chip">Search data</span><span class="rx__chip">Crawl</span><span class="rx__chip">Competitors</span>` : null],
    ['Owner', kept ? w.owner : null],
    ['Review', kept ? 'Four weeks after the change' : null],
  ];
  const ticket = (kept: boolean) => html`<div class="rx__side${kept ? ' is-kept' : ''}">
    <p class="bx-k rx__k">${kept ? 'Context kept' : 'Context lost'}</p>
    <div class="rx__ticket">
      ${kept ? html`<span class="bx-ticks" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="br"></i><i class="bl"></i></span>` : ''}
      <div class="rx__card">
        <p class="rx__id"><span class="bx-n">${w.task}</span><span class="bx-k">Done</span></p>
        <p class="rx__title">Update the service page</p>
        <dl class="rx__fields">${fields(kept).map(([k, v]) => html`<div><dt class="bx-k">${k}</dt><dd>${v ?? html`<span class="rx__blank"></span>`}</dd></div>`)}</dl>
      </div>
    </div>
    <div class="rx__link"><i></i></div>
    <div class="rx__report"><span class="bx-k">January report</span><span class="rx__to">${kept ? html`→ ${w.task}` : 'no link to the task'}</span></div>
  </div>`;

  const markup = html`<figure class="bx rx" role="img" aria-label="The same task, update the service page, shown twice. Without context, its why, evidence, owner and review are blank and the January report can't link to it. With context, the reason, evidence, owner and review travel with the task, and the report links back to it. Illustrative example.">
  <div class="bx-grid" aria-hidden="true"></div>
  <div class="rx__grid">${ticket(false)}${ticket(true)}</div>
  <div class="bx-foot"><span class="bx-k">Illustrative example</span></div>
</figure>`;
  return { root: frag(markup) };
}

export default defineComposition({
  uses: ['task-comparison'],
  variants: { article: build, 'article-mobile': build },
});
