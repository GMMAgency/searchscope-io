/**
 * OS01-02: Investigate the topic, not the dashboards (site idiom).
 * A light window, like the homepage hero, holds the topic's clicks and four
 * short question-and-answer rows. Beside it, the one ink-bordered card: the
 * strategist's decision, citing the rows it rests on.
 */
import { defineComposition, type BuildContext } from '../../engine/types';
import { html, frag } from '../../engine/html';
import { spark, lineSvg } from '../../components/article';
import { OC, figures, fmt } from '../../fixtures/office-cleaning';

function build(_ctx: BuildContext<unknown>) {
  const d = OC;
  const f = figures();
  const n = d.months.length;
  const clicks = spark(d.search.clicks, { min: 1000, max: 1700, padY: 8 });
  const xAt = (i: number) => (i / (n - 1)) * 100;
  const rows = [
    { k: 'Rankings', q: 'Did positions fall?', a: html`<span class="bx-v">${f.posFrom} → ${f.posTo}</span>` },
    { k: 'Demand', q: 'Did the market shrink?', a: html`<span class="bx-v" data-tone="rise">↗ ${f.demandPct}%</span>` },
    { k: 'Site', q: 'What changed on the site?', a: html`<span class="bx-v" data-tone="weak">links ${d.siteChange.linksBefore} → ${d.siteChange.linksAfter}</span>`, ref: true },
    { k: 'Competitors', q: 'Who covers it better?', a: html`<span class="bx-v">${f.theirPages} vs ${f.yourPages} pages</span>`, ref: true },
  ];

  const markup = html`<figure class="bx iv" role="img" aria-label="${`An investigation of commercial office cleaning. Clicks fell from ${fmt(f.clicksFrom)} to ${fmt(f.clicksTo)}, ${Math.abs(f.clicksPct)}% since ${f.since}, after a ${d.siteChange.date} navigation change. Positions held, demand rose ${f.demandPct}%, internal links fell from ${d.siteChange.linksBefore} to ${d.siteChange.linksAfter}, and a competitor has ${f.theirPages} related pages against ${f.yourPages}. The strategist's decision, based on the site and competitor evidence: check the site change before rewriting the page. Illustrative example.`}">
  <div class="bx-grid" aria-hidden="true"></div>
  <div class="iv__wrap">
    <div class="bx-win iv__win">
      <div class="bx-win__bar"><i></i><i></i><i></i><span>Investigation · ${d.topic}</span></div>
      <div class="iv__chart">
        <div class="iv__head"><span class="bx-k">Clicks · 12 months</span><span class="iv__now"><b>${fmt(f.clicksTo)}</b><span class="bx-v" data-tone="fall">↘ ${Math.abs(f.clicksPct)}%</span></span></div>
        <div class="iv__plot">
          <i class="iv__mark" style="left:${xAt(d.siteChange.monthIndex)}%"><span>${d.siteChange.date}</span></i>
          ${lineSvg([{ d: clicks.d, cls: 'iv__line' }])}
          <i class="iv__dot" style="left:${clicks.at(n - 1).left};top:${clicks.at(n - 1).top}"></i>
        </div>
        <div class="iv__axis"><span>${d.months[0]}</span><span>${d.baselineMonth}</span><span>${d.months[n - 1]}</span></div>
      </div>
      <ul class="iv__rows">${rows.map((r) => html`<li${r.ref ? html` class="is-ref"` : ''}><span class="bx-k">${r.k}</span><span class="iv__q">${r.q}</span>${r.a}</li>`)}</ul>
    </div>
    <span class="bx-arrow iv__arrow">→</span>
    <div class="iv__decide">
      <span class="bx-ticks" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="br"></i><i class="bl"></i></span>
      <div class="bx-out">
        <p class="bx-k">Decision · strategist</p>
        <p class="bx-out__t">Check the site change before a rewrite.</p>
        <p class="iv__based"><span class="bx-k">Based on</span><span class="iv__chip">Site</span><span class="iv__chip">Competitors</span></p>
        <p class="bx-out__d">Logged as a change. Review four weeks after.</p>
      </div>
    </div>
  </div>
  <div class="bx-foot"><span class="bx-k">Illustrative example</span></div>
</figure>`;
  return { root: frag(markup) };
}

export default defineComposition({
  uses: ['investigation-workspace'],
  variants: { article: build, 'article-mobile': build },
});
