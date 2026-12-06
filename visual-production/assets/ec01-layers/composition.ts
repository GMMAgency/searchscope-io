/**
 * EC01 three-layer model: one buyer question read down through the answer,
 * citation and website layers. Content comes from the fixture's layers
 * block; the pass count under the checks is computed.
 */
import { defineComposition, type BuildContext } from '../../engine/types';
import { html, frag } from '../../engine/html';
import { EC, brandName } from '../../fixtures/entity-coverage';

function build(_ctx: BuildContext<unknown>) {
  const d = EC;
  const L = d.layers;
  const core = d.entities.filter((e) => e.core);
  const passed = L.checks.filter((c) => c.pass).length;
  const layer = (n: string, name: string, sub: string, body: unknown, framed = false) => html`<section class="ly__layer">
    <div class="ly__label"><span class="bx-n">${n}</span><p class="ly__ln">${name}</p><p class="ly__ls">${sub}</p></div>
    <div class="ly__body${framed ? ' is-framed' : ''}">${framed ? html`<span class="bx-ticks" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="br"></i><i class="bl"></i></span>` : ''}${body}</div>
  </section>`;

  const answer = html`<div class="ly__panel">
    <p class="bx-k">Entities in the answer</p>
    <ul class="ly__chips">${core.map((e) => html`<li>${e.name}</li>`)}</ul>
    <p class="bx-k ly__k2">Brands</p>
    <ul class="ly__brands">${L.brands.map((b) => html`<li data-b="${b.brand}"><span>${brandName(b.brand)}</span><span class="bx-v">${b.outcome}</span></li>`)}</ul>
  </div>`;
  const cite = html`<div class="ly__panel">
    <ul class="ly__cites">${L.cited.map(
      (c) => html`<li><span class="ly__page">${c.page}</span><span class="ly__owner bx-k">${c.owner}</span><span class="bx-arrow">→</span><span class="ly__to${c.supports ? '' : ' is-none'}">${c.supports ? brandName(c.supports) : 'no brand link'}</span></li>`,
    )}</ul>
  </div>`;
  const site = html`<div class="ly__panel ly__panel--site">
    <p class="ly__checked"><span class="ly__page">${L.checkedPage}</span><span class="bx-v">${passed} of ${L.checks.length} checks</span></p>
    <ul class="ly__checks">${L.checks.map((c) => html`<li class="${c.pass ? 'is-pass' : 'is-fail'}"><span class="ly__mark">${c.pass ? '✓' : '✕'}</span>${c.name}</li>`)}</ul>
  </div>`;

  const markup = html`<figure class="bx ly" role="img" aria-label="${`A buyer question read through three layers. Answer layer: ${core.map((e) => e.name).join(', ')}; ${L.brands.map((b) => `${brandName(b.brand)} ${b.outcome.toLowerCase()}`).join(', ')}. Citation layer: ${L.cited.map((c) => `${c.page} (${c.owner}) ${c.supports ? `supports ${brandName(c.supports)}` : 'has no brand link'}`).join('; ')}. Website layer: ${L.checkedPage} passes ${passed} of ${L.checks.length} checks, failing ${L.checks.filter((c) => !c.pass).map((c) => c.name.toLowerCase()).join(' and ')}. Illustrative example.`}">
  <div class="bx-grid" aria-hidden="true"></div>
  <div class="ly__wrap">
    <div class="ly__q"><span class="bx-k">Buyer question</span><p>${d.question}</p></div>
    ${layer('01', 'Answer layer', 'What the buyer sees', answer)}
    ${layer('02', 'Citation layer', 'The evidence the answer used', cite)}
    ${layer('03', 'Website layer', 'What the client gives it to quote', site, true)}
  </div>
  <div class="bx-foot"><span class="bx-k" data-vp-stamp="illustrative">Illustrative example</span></div>
</figure>`;
  return { root: frag(markup) };
}

export default defineComposition({
  uses: ['evidence-layers'],
  variants: { article: build, 'article-mobile': build },
});
