/**
 * OS01-02 B: The same evidence, read together (site language).
 * One clicks trend, drawn large, with three aligned small charts beneath.
 * Every row shares the dates, the selected period and the 14 Aug marker but
 * keeps its own honest scale. Two evidence rows and the caveat close it.
 */
import { defineComposition, type BuildContext } from '../../engine/types';
import { html, frag, type Raw } from '../../engine/html';
import { spark, lineSvg } from '../../components/article';
import { OC, figures, fmt } from '../../fixtures/office-cleaning';

function build(_ctx: BuildContext<unknown>) {
  const d = OC;
  const f = figures();
  const n = d.months.length;
  const b = d.months.indexOf(d.baselineMonth);
  const xAt = (i: number) => (i / (n - 1)) * 100;
  const clicks = spark(d.search.clicks, { min: 1000, max: 1700, padY: 6 });
  const position = spark(d.search.position, { min: 1, max: 6, invert: true, padY: 16 });
  const demand = spark(d.demand, { min: 7000, max: 11000, padY: 16 });
  const lk = spark(d.internalLinks, { min: 0, max: 50, padY: 16 });
  const step = lk.pts.map((p, i) => (i === 0 ? `M${p.x},${p.y}` : `H${p.x} V${p.y}`)).join(' ');
  const yC = (v: number) => 6 + (1 - (v - 1000) / 700) * 88;
  const band = (label = false) => html`<i class="ae__band" style="left:${xAt(b)}%">${label ? html`<span>Since ${f.since}</span>` : ''}</i><i class="ae__mark" style="left:${xAt(d.siteChange.monthIndex)}%">${label ? html`<span>Nav change · ${d.siteChange.date}</span>` : ''}</i>`;
  const row = (k: string, v: Raw, svg: Raw) => html`<div class="ae__row"><span class="bx-k">${k}</span><div class="ae__plot">${band()}${svg}</div><span class="ae__v">${v}</span></div>`;

  const markup = html`<figure class="bx ae" role="img" aria-label="${`Four aligned charts for commercial office cleaning over 12 months, with the period since ${f.since} shaded and a ${d.siteChange.date} navigation change marked. Clicks fall from ${fmt(f.clicksFrom)} to ${fmt(f.clicksTo)}. Average position moves from ${f.posFrom} to ${f.posTo}. Estimated demand rises ${f.demandPct}%. Internal links into the page drop from ${d.siteChange.linksBefore} to ${d.siteChange.linksAfter} at the change. A competitor has ${f.theirPages} related pages against ${f.yourPages}, and a sampled AI answer doesn't cite the page. These suggest where to look, not what caused the decline. Illustrative example.`}">
  <div class="ae__panel">
    <div class="ae__hero">
      <div class="ae__hk"><span class="bx-k">Clicks</span><b>${fmt(f.clicksTo)}</b><span class="bx-v" data-tone="fall">↘ ${Math.abs(f.clicksPct)}% since ${f.since}</span></div>
      <div class="ae__plot ae__plot--hero">
        ${[1000, 1300, 1600].map((v) => html`<i class="ae__grid" style="top:${yC(v)}%"><span>${fmt(v)}</span></i>`)}
        ${band(true)}
        ${lineSvg([{ d: clicks.d, cls: 'ae__clicks' }])}
        <i class="ae__dot" style="left:${clicks.at(n - 1).left};top:${clicks.at(n - 1).top}"></i>
      </div>
      <span></span>
    </div>
    ${row('Avg position', html`<span class="bx-v">${f.posFrom} → ${f.posTo}</span>`, lineSvg([{ d: position.d, cls: 'ae__s ae__s--grey' }]))}
    ${row('Demand', html`<span class="bx-v" data-tone="rise">↗ ${f.demandPct}%</span>`, lineSvg([{ d: demand.d, cls: 'ae__s', dash: true }]))}
    ${row('Links in', html`<span class="bx-v" data-tone="weak">${d.siteChange.linksBefore} → ${d.siteChange.linksAfter}</span>`, lineSvg([{ d: step, cls: 'ae__s ae__s--warn' }]))}
    <div class="ae__axis"><span></span><div class="ae__months">${d.months.map((m, i) => html`<span style="left:${xAt(i)}%">${i % 2 === 0 || i === n - 1 ? m : ''}</span>`)}</div><span></span></div>
    <ul class="ae__more">
      <li><span class="bx-k">Competitors</span><span>${d.competitor.name} has <b class="bx-v">${f.theirPages}</b> related pages, you have <b class="bx-v">${f.yourPages}</b></span></li>
      <li><span class="bx-k">AI answers</span><span>A sampled answer cites ${f.citedCount} other sources, not this page</span></li>
    </ul>
    <p class="ae__note">These suggest where to look, not what caused the decline.</p>
  </div>
  <div class="bx-foot"><span class="bx-k">Illustrative example</span></div>
</figure>`;
  return { root: frag(markup) };
}

export default defineComposition({
  uses: ['aligned-evidence'],
  variants: { article: build, 'article-mobile': build },
});
