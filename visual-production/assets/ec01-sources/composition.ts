/**
 * EC01 citation network: a three-column flow (cited source group, quoted
 * entity, associated brand). Every node height and ribbon is computed from
 * the fixture's two matrices at one scale, so the columns always balance.
 * Desktop draws the flow; the phone gets the two ends as ranked bars,
 * because a three-column flow can't keep its labels at 358px.
 */
import { defineComposition, type BuildContext } from '../../engine/types';
import { Timeline } from '../../engine/timeline';
import { html, frag, raw, esc } from '../../engine/html';
import { EC, citationTotals, entityName, brandName } from '../../fixtures/entity-coverage';

const THIRD = new Set(['publishers', 'industry', 'primary']);
const ENTITY_ORDER = ['citation-tracking', 'recommended-vs-mentioned', 'competitor-monitoring', 'answer-volatility'];
const BRAND_ORDER = ['a', 'b', 'client', 'none'];

type Node = { id: string; label: string; n: number; y: number; h: number };

export function layout(d = EC, H = 420, gap = 14) {
  const t = citationTotals(d);
  const src = t.bySource.map((s) => ({ id: s.id, label: s.name, n: s.n }));
  const ent = ENTITY_ORDER.map((id) => ({ id, label: entityName(id, d), n: t.byEntity.find((e) => e.id === id)!.n }));
  const brd = BRAND_ORDER.map((id) => ({ id, label: brandName(id, d), n: t.byBrand.find((b) => b.id === id)!.n }));
  const k = (H - gap * (src.length - 1)) / t.total;
  const stack = (col: { id: string; label: string; n: number }[]): Node[] => {
    const used = t.total * k + gap * (col.length - 1);
    let y = (H - used) / 2;
    return col.map((c) => {
      const node = { ...c, y, h: c.n * k };
      y += node.h + gap;
      return node;
    });
  };
  return { t, k, src: stack(src), ent: stack(ent), brd: stack(brd) };
}

function ribbon(x1: number, y1: number, x2: number, y2: number, h: number) {
  const m = (x1 + x2) / 2;
  return `M${x1},${y1}C${m},${y1} ${m},${y2} ${x2},${y2}L${x2},${y2 + h}C${m},${y2 + h} ${m},${y1 + h} ${x1},${y1 + h}Z`;
}

function svg() {
  const d = EC;
  const W = 792;
  const H = 420;
  const NW = 10;
  const X = [196, 432, 642];
  const L = layout(d, H);
  const k = L.k;
  const out: string[] = [];
  // left ribbons: source -> entity, stacked in entity order at the source, source order at the entity
  const srcOff: Record<string, number> = Object.fromEntries(L.src.map((s) => [s.id, s.y]));
  const entInOff: Record<string, number> = Object.fromEntries(L.ent.map((e) => [e.id, e.y]));
  for (const s of L.src) {
    const row = d.sources.find((x) => x.id === s.id)!.toEntity as Record<string, number>;
    out.push(`<g class="sk__lg" data-src="${s.id}">`);
    for (const e of L.ent) {
      const v = row[e.id] ?? 0;
      if (!v) continue;
      const h = v * k;
      out.push(`<path class="sk__r" data-s="${THIRD.has(s.id) ? 'third' : s.id}" d="${ribbon(X[0] + NW, srcOff[s.id], X[1], entInOff[e.id], h)}"/>`);
      srcOff[s.id] += h;
      entInOff[e.id] += h;
    }
    out.push('</g>');
  }
  // right ribbons: entity -> brand
  const entOutOff: Record<string, number> = Object.fromEntries(L.ent.map((e) => [e.id, e.y]));
  const brdOff: Record<string, number> = Object.fromEntries(L.brd.map((b) => [b.id, b.y]));
  for (const e of L.ent) {
    const row = (d.entityToBrand as Record<string, Record<string, number>>)[e.id];
    out.push(`<g class="sk__rg" data-ent="${e.id}">`);
    for (const b of L.brd) {
      const v = row[b.id] ?? 0;
      if (!v) continue;
      const h = v * k;
      out.push(`<path class="sk__r" data-b="${b.id}" d="${ribbon(X[1] + NW, entOutOff[e.id], X[2], brdOff[b.id], h)}"/>`);
      entOutOff[e.id] += h;
      brdOff[b.id] += h;
    }
    out.push('</g>');
  }
  const nodes = (col: Node[], x: number, side: 'l' | 'r' | 'm', kind: string) =>
    col
      .map((n) => {
        const cy = n.y + n.h / 2;
        const tx = side === 'l' ? x - 10 : side === 'r' ? x + NW + 10 : x + NW + 8;
        const anchor = side === 'l' ? 'end' : 'start';
        const attr = kind === 'src' ? `data-s="${THIRD.has(n.id) ? 'third' : n.id}"` : kind === 'brd' ? `data-b="${n.id}"` : '';
        return `<g class="sk__ng" data-col="${kind}"><rect class="sk__node" ${attr} x="${x}" y="${n.y.toFixed(1)}" width="${NW}" height="${n.h.toFixed(1)}" rx="2"/>` +
          `<text class="sk__t${side === 'm' ? ' sk__t--m' : ''}" x="${tx}" y="${cy.toFixed(1)}" text-anchor="${anchor}" dominant-baseline="central"><tspan class="sk__name">${esc(n.label)}</tspan><tspan class="sk__val" dx="7">${n.n}</tspan></text></g>`;
      })
      .join('');
  return `<svg class="sk__svg" viewBox="0 0 ${W} ${H}" aria-hidden="true">${out.join('')}${nodes(L.src, X[0], 'l', 'src')}${nodes(L.ent, X[1], 'm', 'ent')}${nodes(L.brd, X[2], 'r', 'brd')}</svg>`;
}

function reads() {
  const t = citationTotals(EC);
  const clientSite = t.bySource.find((s) => s.id === 'client-site')!.n;
  const clientTied = t.byBrand.find((b) => b.id === 'client')!.n;
  const a = t.byBrand.find((b) => b.id === 'a')!.n;
  return html`<ul class="sk__read">
    <li class="bx-pill"><span class="sk__rl">Third-party pages</span><span class="bx-v">${t.thirdParty} of ${t.total}</span><span class="bx-v sk__pct">${t.thirdPartyPct}%</span></li>
    <li class="bx-pill"><span class="sk__rl">Competitor A</span><span class="bx-v">${a} associations</span></li>
    <li class="bx-pill"><span class="sk__rl">Client site cited</span><span class="bx-v">${clientSite}</span><span class="bx-arrow">→</span><span class="sk__rl">tied to client</span><span class="bx-v">${clientTied}</span></li>
  </ul>`;
}

function alt() {
  const t = citationTotals(EC);
  return `Flow of ${t.total} citations from sampled answers. Sources: ${t.bySource.map((s) => `${s.name} ${s.n}`).join(', ')}. Quoted entities: ${t.byEntity.map((e) => `${e.name} ${e.n}`).join(', ')}. Associated brand: ${t.byBrand.map((b) => `${b.name} ${b.n}`).join(', ')}. Illustrative example.`;
}

function desk(_ctx: BuildContext<unknown>) {
  const d = EC;
  const t = citationTotals(d);
  const markup = html`<figure class="bx sk" role="img" aria-label="${alt()}">
  <div class="bx-grid" aria-hidden="true"></div>
  <div class="sk__wrap">
    <p class="sk__meta"><span class="bx-k">${t.total} citations</span><span class="bx-k">${d.answers} answers</span><span class="bx-k">${d.engines} AI engines</span></p>
    <div class="sk__cols"><span class="bx-k">Cited page, grouped</span><span class="bx-k">Quoted entity</span><span class="bx-k">Associated brand</span></div>
    ${raw(svg())}
    <ul class="sk__key"><li><i data-s="client-site"></i>Client website</li><li><i data-s="competitor-sites"></i>Competitor websites</li><li><i data-s="third"></i>Third-party pages</li></ul>
    ${reads()}
  </div>
  <div class="bx-foot"><span class="bx-k" data-vp-stamp="illustrative">Illustrative example</span></div>
</figure>`;
  return { root: frag(markup) };
}

/**
 * Looping video: the frame stays, then the picture builds in the order a
 * citation travels. Sources, their ribbons to the entities, the entities,
 * their ribbons to the brands, the brands, then the three readings. Each
 * move is an entrance of 600ms or less (Instrument v1.4 section 13); the
 * built frame holds before the loop restarts, and that frame is the poster.
 */
export const MOTION = { length: 10.5 };

function deskMotion(ctx: BuildContext<unknown>) {
  const { root } = desk(ctx);
  const tl = new Timeline();
  tl.scene('build', 0, MOTION.length);
  const q = (sel: string) => [...root.querySelectorAll(sel)];
  tl.enter(root.querySelector('.sk__meta'), 0.15, { rise: 6 });
  const heads = q('.sk__cols > .bx-k');
  tl.enter(heads[0], 0.35, { rise: 0 });
  q('.sk__ng[data-col="src"]').forEach((g, i) => tl.enter(g, 0.6 + i * 0.13, { rise: 6 }));
  tl.enter(heads[1], 2.6, { rise: 0 });
  tl.enter(heads[2], 4.25, { rise: 0 });
  q('.sk__lg').forEach((g, i) => tl.reveal(g, 1.45 + i * 0.22));
  q('.sk__ng[data-col="ent"]').forEach((g, i) => tl.enter(g, 2.75 + i * 0.13, { rise: 6 }));
  q('.sk__rg').forEach((g, i) => tl.reveal(g, 3.35 + i * 0.22));
  q('.sk__ng[data-col="brd"]').forEach((g, i) => tl.enter(g, 4.4 + i * 0.13, { rise: 6 }));
  tl.enter(root.querySelector('.sk__key'), 5.0, { rise: 0 });
  q('.sk__read > li').forEach((li, i) => tl.enter(li, 5.4 + i * 0.4, { rise: 8 }));
  return { root, timeline: tl };
}

function phone(_ctx: BuildContext<unknown>) {
  const d = EC;
  const t = citationTotals(d);
  const max = Math.max(...t.bySource.map((s) => s.n), ...t.byBrand.map((b) => b.n));
  const bars = (rows: { id: string; name: string; n: number }[], attr: 's' | 'b') =>
    html`<ul class="sk__bars">${rows.map(
      (r) => html`<li><span class="sk__bn">${r.name}</span><span class="sk__track"><i ${raw(`data-${attr}="${attr === 's' && THIRD.has(r.id) ? 'third' : r.id}"`)} style="${`width:${(r.n / max) * 100}%`}"></i></span><span class="bx-v">${r.n}</span></li>`,
    )}</ul>`;
  const markup = html`<figure class="bx sk sk--phone" role="img" aria-label="${alt()}">
  <div class="bx-grid" aria-hidden="true"></div>
  <div class="sk__wrap">
    <p class="sk__meta"><span class="bx-k">${t.total} citations</span><span class="bx-k">${d.answers} answers</span></p>
    <div class="sk__panel"><p class="bx-k">Where the citations came from</p>${bars(t.bySource, 's')}</div>
    <p class="sk__via"><span class="bx-arrow">↓</span><span class="bx-k">via the entity each was quoted for</span></p>
    <div class="sk__panel"><p class="bx-k">Which brand got the association</p>${bars(BRAND_ORDER.map((id) => t.byBrand.find((b) => b.id === id)!), 'b')}</div>
    ${reads()}
  </div>
  <div class="bx-foot"><span class="bx-k" data-vp-stamp="illustrative">Illustrative example</span></div>
</figure>`;
  return { root: frag(markup) };
}

export default defineComposition({
  uses: ['citation-flow'],
  variants: { article: desk, 'article-mobile': phone, 'article-motion': deskMotion },
});
