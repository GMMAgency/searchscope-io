/**
 * OS01-01 A: A wider field of view (site language).
 * The ranking view is the innermost frame. Each wider frame adds one kind of
 * evidence about the same topic, labelled where it is added.
 */
import { defineComposition, type BuildContext } from '../../engine/types';
import { html, frag } from '../../engine/html';
import { OC, figures } from '../../fixtures/office-cleaning';

function build(_ctx: BuildContext<unknown>) {
  const d = OC;
  const f = figures();
  const pill = (label: string, v: string, tone?: string) => html`<span class="bx-pill">${label}<span class="bx-v"${tone ? html` data-tone="${tone}"` : ''}>${v}</span></span>`;
  const markup = html`<figure class="bx fv" role="img" aria-label="${`Four nested frames around commercial office cleaning. Inside, the ranking view shows position ${d.rankings[0].position}. The next frame adds the site: clicks down ${Math.abs(f.clicksPct)}%, internal links down from ${d.siteChange.linksBefore} to ${d.siteChange.linksAfter}, content last updated in ${d.siteChange.lastContentUpdate}. The next adds the market: a competitor with ${f.theirPages} related pages against ${f.yourPages}, demand up ${f.demandPct}%. The outer frame adds AI answers, where the page isn't cited. Illustrative example.`}">
  <div class="bx-grid" aria-hidden="true"></div>
  <div class="fv__wrap">
    <section class="fv__r fv__r4"><span class="fv__lg">+ AI answers</span>
      <section class="fv__r fv__r3"><span class="fv__lg">+ Your market</span>
        <section class="fv__r fv__r2"><span class="fv__lg">+ Your site</span>
          <section class="fv__r fv__r1"><span class="fv__lg fv__lg--top">The ranking view</span>
            <ul class="fv__rank">${d.rankings.slice(0, 3).map((r) => html`<li class="${r.selected ? 'is-sel' : ''}"><span>${r.query}</span><span class="bx-v">pos ${r.position}</span></li>`)}</ul>
          </section>
          <div class="fv__side">${pill('Clicks', `↘ ${Math.abs(f.clicksPct)}%`, 'fall')}</div>
          <div class="fv__bottom">${pill('Links in', `${d.siteChange.linksBefore} → ${d.siteChange.linksAfter}`, 'weak')}${pill('Content', d.siteChange.lastContentUpdate.slice(0, 3))}</div>
        </section>
        <div class="fv__side">${pill('Competitors', `${f.theirPages} vs ${f.yourPages}`)}</div>
        <div class="fv__bottom">${pill('Demand', `↗ ${f.demandPct}%`, 'rise')}</div>
      </section>
      <div class="fv__bottom">${pill('AI answers', 'not cited')}</div>
    </section>
  </div>
  <div class="bx-foot"><span class="bx-k">Illustrative example</span></div>
</figure>`;
  return { root: frag(markup) };
}

export default defineComposition({
  uses: ['field-of-view'],
  variants: { article: build, 'article-mobile': build },
});
