/**
 * Brand marks. Drawn from public/brand/searchscope-mark.svg (the 28-unit grid,
 * 1.7 stroke, one bright node, one faint point). currentColor only: the mark
 * is ink or paper, never a data hue.
 */
import { h, s } from '../engine/dom';

export function mark(size = 28) {
  return s(
    'svg',
    { class: 'vp-mark', width: size, height: size, viewBox: '0 0 28 28', fill: 'none', 'aria-hidden': 'true' },
    s(
      'g',
      { stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' },
      s('path', { d: 'M5 10 V5 H10' }),
      s('path', { d: 'M18 5 H23 V10' }),
      s('path', { d: 'M23 18 V23 H18' }),
      s('path', { d: 'M10 23 H5 V18' }),
    ),
    s('rect', { x: 15, y: 8, width: 4.6, height: 4.6, fill: 'currentColor' }),
    s('rect', { x: 8.6, y: 15, width: 2.6, height: 2.6, fill: 'currentColor', opacity: 0.45 }),
  );
}

/** The logotype: compact, lowercase, Geist Mono 500, -0.04em. Never varied. */
export function wordmark() {
  return h('span', { class: 'vp-wordmark', 'aria-label': 'Searchscope' }, 'searchscope');
}

/** Mark + wordmark. `size` is the mark height in px; the wordmark scales with it. */
export function lockup(size = 28) {
  return h('span', { class: 'vp-lockup', style: { '--lockup': `${size}px` } }, mark(size), wordmark());
}
