/**
 * OS01-01: One page, seven readings (site idiom).
 * The service page sits in a light window, the one framed element. Seven
 * short readings in the site's mono pills are joined to the page edge by
 * straight hairlines at the height of the part of the page they're about.
 */
import { defineComposition, type BuildContext } from '../../engine/types';
import { html, frag } from '../../engine/html';
import { OC, figures } from '../../fixtures/office-cleaning';

function build(_ctx: BuildContext<unknown>) {
  const d = OC;
  const f = figures();
  type R = { n: number; side: 'L' | 'R'; at: string; label: string; v: string; tone?: string };
  const readings: R[] = [
    { n: 2, side: 'L', at: 'bar', label: 'Clicks', v: `↘ ${Math.abs(f.clicksPct)}%`, tone: 'fall' },
    { n: 1, side: 'L', at: 'h1', label: 'Rankings', v: `pos ${d.rankings[0].position}` },
    { n: 4, side: 'L', at: 'intro', label: 'Content', v: `${d.siteChange.lastContentUpdate.slice(0, 3)}` },
    { n: 7, side: 'L', at: 'faq', label: 'AI answers', v: 'not cited' },
    { n: 3, side: 'R', at: 'nav', label: 'Links in', v: `${d.siteChange.linksBefore} → ${d.siteChange.linksAfter}`, tone: 'weak' },
    { n: 6, side: 'R', at: 'h1', label: 'Demand', v: `↗ ${f.demandPct}%`, tone: 'rise' },
    { n: 5, side: 'R', at: 'sectors', label: 'Competitors', v: `${f.theirPages} vs ${f.yourPages}` },
  ];
  const pill = (r: R) => html`<li class="ln__r" data-side="${r.side}" data-at="${r.at}" data-n="${r.n}" style="order:${r.n}"><span class="bx-pill"><span class="bx-n">${String(r.n).padStart(2, '0')}</span><span class="ln__l">${r.label}</span><span class="bx-v"${r.tone ? html` data-tone="${r.tone}"` : ''}>${r.v}</span></span></li>`;

  const markup = html`<figure class="bx ln" role="img" aria-label="${`A service page for commercial office cleaning, with seven readings joined to it: clicks down ${Math.abs(f.clicksPct)}%, position ${d.rankings[0].position}, content last updated in ${d.siteChange.lastContentUpdate}, internal links down from ${d.siteChange.linksBefore} to ${d.siteChange.linksAfter}, estimated demand up ${f.demandPct}%, a competitor with ${f.theirPages} related pages against ${f.yourPages}, and a sampled AI answer that doesn't cite the page. Illustrative example.`}">
  <div class="bx-grid" aria-hidden="true"></div>
  <div class="ln__stage">
    <ol class="ln__col ln__col--l">${readings.filter((r) => r.side === 'L').map(pill)}</ol>
    <div class="ln__page">
      <span class="bx-ticks" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="br"></i><i class="bl"></i></span>
      <div class="bx-win">
        <div class="bx-win__bar" data-pin="bar"><i></i><i></i><i></i><span>${d.site}${d.page}</span></div>
        <div class="ln__nav" data-pin="nav"><b></b><span></span><span></span><span></span><span></span></div>
        <div class="ln__body">
          <h4 class="ln__h1" data-pin="h1">Commercial office cleaning</h4>
          <div class="ln__lines" data-pin="intro"><i style="width:94%"></i><i style="width:86%"></i><i style="width:58%"></i></div>
          <span class="ln__btn"></span>
          <div class="ln__sectors" data-pin="sectors"><span></span><span></span><span class="is-gap"></span></div>
          <div class="ln__faq" data-pin="faq"><i></i><i></i><i></i></div>
        </div>
      </div>
    </div>
    <ol class="ln__col ln__col--r">${readings.filter((r) => r.side === 'R').map(pill)}</ol>
    <svg class="ln__wires" aria-hidden="true"></svg>
  </div>
  <div class="bx-foot"><span class="bx-k">Illustrative example</span></div>
</figure>`;
  const root = frag(markup);
  requestAnimationFrame(() => place(root));
  return { root };
}

/**
 * Desktop: set each reading at the height of the page part it describes,
 * then draw a straight hairline from the reading to the page edge.
 */
function place(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>('.ln__stage')!;
  const svg = root.querySelector<SVGSVGElement>('.ln__wires')!;
  if (getComputedStyle(svg).display === 'none') return;
  const sb = stage.getBoundingClientRect();
  const k = sb.width / stage.offsetWidth || 1;
  const page = root.querySelector<HTMLElement>('.bx-win')!.getBoundingClientRect();
  const yOf = (at: string) => {
    const el = root.querySelector<HTMLElement>(`[data-pin="${at}"]`)!.getBoundingClientRect();
    return (el.top + el.height / 2 - sb.top) / k;
  };
  let wires = '';
  const used: Record<string, number[]> = { L: [], R: [] };
  root.querySelectorAll<HTMLElement>('.ln__r').forEach((li) => {
    const side = li.dataset.side as 'L' | 'R';
    let y = yOf(li.dataset.at!);
    // keep readings on the same side from overlapping
    for (const u of used[side]) if (Math.abs(u - y) < 44) y = u + 44;
    used[side].push(y);
    const h = li.offsetHeight;
    li.style.top = `${y - h / 2}px`;
    const pillBox = li.querySelector('.bx-pill')!.getBoundingClientRect();
    const x1 = ((side === 'L' ? pillBox.right : pillBox.left) - sb.left) / k;
    const x2 = ((side === 'L' ? page.left : page.right) - sb.left) / k;
    const yp = yOf(li.dataset.at!);
    wires += y === yp ? `<path d="M${x1},${y} H${x2}"/>` : `<path d="M${x1},${y} H${(x1 + x2) / 2} V${yp} H${x2}"/>`;
    wires += `<rect x="${x2 - 3}" y="${yp - 3}" width="6" height="6"/>`;
  });
  svg.setAttribute('viewBox', `0 0 ${stage.offsetWidth} ${stage.offsetHeight}`);
  svg.innerHTML = wires;
}

export default defineComposition({
  uses: ['page-lens'],
  variants: { article: build, 'article-mobile': build },
});
