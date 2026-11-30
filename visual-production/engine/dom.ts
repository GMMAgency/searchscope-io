/**
 * Tiny DOM helpers. Compositions build plain HTML and SVG with these, so the
 * same code runs in the studio, in the renderer and in a public embed without
 * a framework. No module-level DOM access: importing this file in Node is safe.
 */

export type Child = Node | string | number | null | undefined | false | Child[];
export type Attrs = Record<string, unknown> & {
  class?: string | (string | false | null | undefined)[];
  style?: string | Record<string, string | number | undefined>;
  text?: string | number;
};

const SVG_NS = 'http://www.w3.org/2000/svg';

function applyAttrs(el: Element, attrs: Attrs | undefined) {
  if (!attrs) return;
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') {
      const cls = Array.isArray(v) ? v.filter(Boolean).join(' ') : String(v);
      if (cls) el.setAttribute('class', cls);
    } else if (k === 'style') {
      if (typeof v === 'string') el.setAttribute('style', v);
      else {
        const st = (el as HTMLElement).style;
        for (const [sk, sv] of Object.entries(v as Record<string, unknown>)) {
          if (sv === undefined) continue;
          if (sk.startsWith('--')) st.setProperty(sk, String(sv));
          else (st as unknown as Record<string, string>)[sk] = typeof sv === 'number' ? `${sv}px` : String(sv);
        }
      }
    } else if (k === 'text') {
      el.textContent = String(v);
    } else if (k.startsWith('on') && typeof v === 'function') {
      el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    } else if (v === true) {
      el.setAttribute(k, '');
    } else {
      el.setAttribute(k, String(v));
    }
  }
}

function append(el: Element, children: Child[]) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else if (c instanceof Node) el.appendChild(c);
    else el.appendChild(document.createTextNode(String(c)));
  }
}

/** HTML element. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs?: Attrs | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  applyAttrs(el, attrs ?? undefined);
  append(el, children);
  return el;
}

/** SVG element. */
export function s<K extends keyof SVGElementTagNameMap>(tag: K, attrs?: Attrs | null, ...children: Child[]): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  applyAttrs(el, attrs ?? undefined);
  append(el, children);
  return el;
}

/** Format helpers shared by every composition, so numbers read the same everywhere. */
export const fmt = {
  int: (n: number) => Math.round(n).toLocaleString('en-US'),
  pct: (n: number, dp = 0) => `${(n * 100).toFixed(dp)}%`,
  signedPct: (n: number, dp = 0) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n * 100).toFixed(dp)}%`,
  pts: (n: number, dp = 1) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(dp)} pts`,
  compact: (n: number) =>
    Math.abs(n) >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : Math.abs(n) >= 1e3 ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}k` : `${Math.round(n)}`,
};

/** Arrows that always travel with coloured change text (never colour alone). */
export const arrow = { up: '↗', down: '↘', flat: '→' } as const;
