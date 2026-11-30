/**
 * Markup helpers for bespoke article graphics. Compositions write readable
 * HTML/SVG templates; every interpolated value is escaped unless wrapped in
 * raw(). Safe to import in Node (no DOM access until frag() is called).
 */
export interface Raw {
  __raw: string;
}
export const raw = (s: string): Raw => ({ __raw: s });

export function esc(v: unknown): string {
  return String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function piece(v: unknown): string {
  if (v === null || v === undefined || v === false) return '';
  if (Array.isArray(v)) return v.map(piece).join('');
  if (typeof v === 'object' && '__raw' in (v as Raw)) return (v as Raw).__raw;
  return esc(v);
}

/** Tagged template: html`<p>${text}</p>` returns a Raw string. */
export function html(strings: TemplateStringsArray, ...vals: unknown[]): Raw {
  let out = '';
  strings.forEach((s, i) => (out += s + (i < vals.length ? piece(vals[i]) : '')));
  return raw(out);
}

/** Turn markup into an element (the first element in it). */
export function frag(markup: Raw): HTMLElement {
  const t = document.createElement('template');
  t.innerHTML = markup.__raw.trim();
  return t.content.firstElementChild as HTMLElement;
}
