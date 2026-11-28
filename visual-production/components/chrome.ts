/**
 * Canvas chrome and type roles shared by every asset: motifs, the canvas
 * frame, running header, footer, status labels, source notes and the
 * illustrative-data stamp.
 *
 * The stamp is not optional. canvas() adds it to the footer whenever the
 * asset uses sample data or claims anything short of "live", so a label
 * can't get separated from the visual in an export or a screenshot.
 */
import { h, type Child } from '../engine/dom';
import type { AssetConfig, ClaimStatus, SourceConfig } from '../authoring/schema';
import { CLAIM_STATUS, SOURCE_KIND } from '../authoring/schema';
import { lockup, wordmark } from './brand';

/* ---------- type roles ---------- */
export const eyebrow = (text: string, attrs: Record<string, unknown> = {}) => h('div', { class: 'vp-eyebrow', ...attrs }, text);
export const display = (text: Child) => h('h1', { class: 'vp-display' }, text);
export const title = (text: Child) => h('h2', { class: 'vp-title' }, text);
export const lede = (text: Child) => h('p', { class: 'vp-lede' }, text);
export const body = (text: Child) => h('p', { class: 'vp-body' }, text);
export const label = (text: string) => h('span', { class: 'vp-label' }, text);

export type Tone = 'rise' | 'fall' | 'weak' | 'flat';
export type Dir = 'up' | 'down' | 'flat';
/**
 * A change, always with its arrow: colour never carries meaning alone.
 * Tone is what the change means (colour); dir is which way it went (arrow).
 * They differ on purpose: a rival rising goes up, but reads weak (amber) for us.
 */
export function delta(text: string, tone: Tone, dir?: Dir) {
  const d = dir ?? (tone === 'rise' ? 'up' : tone === 'fall' ? 'down' : 'flat');
  const arrow = d === 'up' ? '↗' : d === 'down' ? '↘' : '→';
  return h('span', { class: 'vp-delta', 'data-tone': tone }, `${arrow} ${text}`);
}

/* ---------- motifs (section 07): decorative, aria-hidden, one each per surface ---------- */
export function ticks(opts: { inset?: number; arm?: number } = {}) {
  return h(
    'span',
    { class: 'vp-ticks', 'aria-hidden': 'true', style: { '--tick-inset': `${opts.inset ?? 16}px`, '--tick-arm': `${opts.arm ?? 16}px` } },
    h('i', { class: 'tl' }),
    h('i', { class: 'tr' }),
    h('i', { class: 'br' }),
    h('i', { class: 'bl' }),
  );
}

export function gridField(opts: { cell?: number; focus?: string } = {}) {
  return h('div', {
    class: 'vp-grid-field',
    'aria-hidden': 'true',
    style: { '--grid-cell': opts.cell ? `${opts.cell}px` : undefined, '--grid-focus': opts.focus },
  });
}

/* ---------- honesty labels ---------- */
export type StatusKind = ClaimStatus | 'illustrative';

export function status(kind: StatusKind, text?: string) {
  const label = text ?? (kind === 'illustrative' ? 'Illustrative data' : CLAIM_STATUS[kind].label);
  return h(
    'span',
    { class: 'vp-status', 'data-status': kind, 'data-vp-stamp': kind },
    h('i', { class: 'vp-status__glyph', 'aria-hidden': 'true' }),
    label,
  );
}

/** The labels an asset must carry, derived from its config. */
export function stampsFor(asset: Pick<AssetConfig, 'sampleData' | 'claimStatus'>, override?: ClaimStatus) {
  const out: HTMLElement[] = [];
  if (asset.sampleData) out.push(status('illustrative'));
  const cs = override ?? asset.claimStatus;
  if (cs !== 'live') out.push(status(cs));
  return out;
}

/** One line per source: what it is, what kind of number, which period. */
export function sourceNote(sources: SourceConfig[], opts: { prefix?: string } = {}) {
  const parts = sources.map((src) => `${src.label} (${SOURCE_KIND[src.kind].label.toLowerCase()}), ${src.period}`);
  return h('p', { class: 'vp-note vp-source', 'data-vp-source': '' }, `${opts.prefix ?? 'Source'}: ${parts.join('; ')}.`);
}

/* ---------- the canvas ---------- */
export interface CanvasParts {
  root: HTMLElement;
  header: HTMLElement;
  body: HTMLElement;
  footer: HTMLElement;
  stamps: HTMLElement;
}

/**
 * A finished frame: running header, body, footer with the wordmark, folio and
 * the asset's stamps. Pass `stamps: false` only for title and end cards whose
 * stamp is printed elsewhere in the frame.
 */
export function canvas(opts: {
  asset: Pick<AssetConfig, 'sampleData' | 'claimStatus'>;
  claim?: ClaimStatus;
  left?: string;
  right?: string;
  folio?: string;
  footerLeft?: Child;
  footerRight?: Child;
  stamps?: boolean;
  className?: string;
}): CanvasParts {
  const header = h(
    'header',
    { class: 'vp-run' },
    opts.left ? h('span', { class: 'vp-run__l' }, opts.left) : null,
    opts.right ? h('span', { class: 'vp-run__r' }, opts.right) : null,
  );
  if (!opts.left && !opts.right) header.classList.add('is-empty');
  const body = h('div', { class: 'vp-body-area' });
  const stamps = h('div', { class: 'vp-stamps' }, opts.stamps === false ? [] : stampsFor(opts.asset, opts.claim));
  const footer = h(
    'footer',
    { class: 'vp-foot' },
    h('div', { class: 'vp-foot__l' }, opts.footerLeft ?? wordmark()),
    stamps,
    opts.folio ? h('span', { class: 'vp-folio' }, opts.folio) : null,
    opts.footerRight ?? null,
  );
  const root = h('div', { class: ['vp-canvas', opts.className] }, header, body, footer);
  return { root, header, body, footer, stamps };
}

/** Title card (section 13): dark, one grid field, one ticked title, mono eyebrow. */
export function titleCard(opts: { eyebrow: string; title: string; sub?: string }) {
  const block = h('div', { class: 'vp-titlecard__block' }, ticks({ inset: 40, arm: 28 }), eyebrow(opts.eyebrow), display(opts.title), opts.sub ? lede(opts.sub) : null);
  const root = h('div', { class: 'vp-titlecard' }, gridField({ cell: 48 }), block, h('div', { class: 'vp-titlecard__foot' }, lockup(30)));
  return { root, block };
}

/** End card: lockup, one line, one CTA, the domain. Holds at least 3 seconds. */
export function endCard(opts: { line: string; cta: string; domain?: string }) {
  const line = h('p', { class: 'vp-endcard__line' }, opts.line);
  const cta = h('p', { class: 'vp-endcard__cta' }, h('span', { class: 'vp-endcard__pill' }, opts.cta), h('span', { class: 'vp-endcard__domain' }, opts.domain ?? 'searchscope.io'));
  const mk = lockup(56);
  const block = h('div', { class: 'vp-endcard__block' }, ticks({ inset: 56, arm: 28 }), mk, line, cta);
  const root = h('div', { class: 'vp-endcard' }, gridField({ cell: 48 }), block);
  return { root, block, mark: mk, line, cta };
}
