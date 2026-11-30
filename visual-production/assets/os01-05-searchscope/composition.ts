/**
 * OS01-05: How Searchscope fits (site idiom).
 * The about page's own diagram, carried one step further: separate sources
 * bracket into one account, and the account brackets out to what the
 * product does with it. External destinations sit dashed and marked not live.
 */
import { defineComposition, type BuildContext } from '../../engine/types';
import { html, frag } from '../../engine/html';
import { OC, figures } from '../../fixtures/office-cleaning';

function build(_ctx: BuildContext<unknown>) {
  const d = OC;
  const f = figures();
  const w = d.work;
  const moments = [
    { k: 'Analyzer', name: 'Content Decay', v: html`<span class="bx-v" data-tone="fall">↘ ${Math.abs(f.clicksPct)}% clicks</span>` },
    { k: 'Agent', name: 'Strategic Advisor', v: html`<span class="sf__s">Check the ${d.siteChange.date} change first</span>` },
    { k: 'Instrument', name: 'Content Studio', v: html`<span class="sf__s">Brief drafted</span>` },
    { k: 'Measurement', name: 'Impact Tracker', v: html`<span class="sf__s">Applied ${w.applied}</span>` },
  ];

  const markup = html`<figure class="bx sf" role="img" aria-label="${`Search Console and a site crawl, plus Command Center, Competitive Landscape, Demand and Trends, and AI and Brand Intelligence, feed one account for commercial office cleaning. From that account, the Content Decay analyzer flags a ${Math.abs(f.clicksPct)}% fall in clicks, the Strategic Advisor suggests checking the ${d.siteChange.date} change first, Content Studio holds the brief, and the Impact Tracker records the change applied on ${w.applied}. Task boards, CRMs, data warehouses and APIs are shown apart as a direction of development, not live.`}">
  <div class="bx-grid" aria-hidden="true"></div>
  <div class="sf__map">
    <div class="sf__in">
      <p class="bx-k">First-party</p>
      <ul class="sf__list">${['Search Console', 'Site crawl'].map((s) => html`<li class="bx-pill">${s}</li>`)}</ul>
      <p class="bx-k sf__k2">Search and AI intelligence</p>
      <ul class="sf__list">${['Command Center', 'Competitive Landscape', 'Demand & Trends', 'AI & Brand'].map((s) => html`<li class="bx-pill">${s}</li>`)}</ul>
    </div>
    <span class="bx-arrow sf__arrow">→</span>
    <div class="sf__core">
      <span class="bx-ticks" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="br"></i><i class="bl"></i></span>
      <div class="bx-out">
        <p class="bx-k">One account</p>
        <p class="bx-out__t">Commercial office cleaning</p>
        <p class="bx-out__d">Every finding, decision, brief and review starts from the same evidence.</p>
      </div>
    </div>
    <span class="bx-arrow sf__arrow">→</span>
    <div class="sf__out">
      <ul class="sf__moments">${moments.map((m) => html`<li class="sf__m"><span class="bx-k">${m.k}</span><b>${m.name}</b>${m.v}</li>`)}</ul>
      <div class="sf__future">
        <p class="bx-k">Direction of development</p><p class="sf__nl">Not live. Where the same evidence could go next.</p>
        <ul>${['Task boards', 'CRM', 'Data warehouse', 'API'].map((s) => html`<li class="bx-pill bx-pill--dashed">${s}</li>`)}</ul>
      </div>
    </div>
  </div>
  <div class="bx-foot"><span class="bx-k">Illustrative example</span></div>
</figure>`;
  return { root: frag(markup) };
}

export default defineComposition({
  uses: ['shared-account'],
  variants: { article: build, 'article-mobile': build },
});
