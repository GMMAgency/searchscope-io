/**
 * Mount an asset variant on a stage of its exact pixel size. Used by the
 * studio preview, the capture page the renderer drives, and the board, so a
 * render is always the preview, never a re-implementation.
 */
import { h } from './dom';
import { PRESETS, type Preset } from './presets';
import type { Built, Composition } from './types';
import type { AssetConfig, VariantConfig } from '../authoring/schema';

export interface AssetEntry {
  config: AssetConfig;
  data: unknown;
  composition: Composition<any>;
}

export interface Mounted {
  stage: HTMLElement;
  built: Built;
  preset: Preset;
  variant: VariantConfig;
  duration: number;
  seek: (t: number) => void;
  issues: () => string[];
}

let fontsReady: Promise<void> | null = null;
/** Load every face and weight a composition can use before anything is measured or captured. */
export function loadFonts(): Promise<void> {
  fontsReady ??= Promise.all(
    ['600 20px Geist', '500 20px Geist', '400 20px Geist', '400 20px "Geist Mono"', '500 20px "Geist Mono"', '400 20px Inter', '500 20px Inter', '600 20px Inter', '400 20px Fraunces'].map((f) => document.fonts.load(f)),
  ).then(() => document.fonts.ready.then(() => undefined));
  return fontsReady;
}

export async function mount(container: HTMLElement, entry: AssetEntry, presetId: string, opts: { mode?: 'light' | 'dark' } = {}): Promise<Mounted> {
  // Compositions read tokens and measure text while they build. A detached
  // container has no computed style, so every size would silently be 0.
  if (!container.isConnected) throw new Error('mount(): attach the container to the document before mounting');
  await loadFonts();
  const variant = entry.config.variants.find((v) => v.preset === presetId);
  if (!variant) throw new Error(`${entry.config.id} has no variant ${presetId} in asset.yaml`);
  const builder = entry.composition.variants[presetId];
  if (!builder) throw new Error(`${entry.config.id}/composition.ts does not build ${presetId}`);
  const base = PRESETS[presetId];
  const preset: Preset = { ...base, width: variant.width ?? base.width, height: variant.height ?? base.height };
  const mode = opts.mode ?? variant.mode;

  const stage = h('div', {
    class: 'vp-stage',
    'data-mode': mode,
    'data-scale': preset.scale,
    'data-asset': entry.config.id,
    'data-variant': presetId,
    style: { width: `${preset.width}px`, height: preset.height ? `${preset.height}px` : undefined },
  });
  container.replaceChildren(stage);

  const durations = new Map(entry.config.scenes.map((sc) => [sc.id, sc.duration]));
  const built = builder({
    asset: entry.config,
    data: entry.data,
    variant,
    preset,
    mode,
    sceneDur: (id, fallback) => durations.get(id) ?? fallback,
    px: (v) => parseFloat(getComputedStyle(stage).getPropertyValue(v)) || 0,
  });
  stage.append(built.root);
  built.timeline?.seek(0);

  const seek = (t: number) => built.timeline?.seek(t);
  return {
    stage,
    built,
    preset,
    variant,
    duration: built.timeline?.duration ?? 0,
    seek,
    issues: () => frameIssues(stage, entry.config),
  };
}

const visible = (el: Element) => {
  const r = (el as HTMLElement).getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return false;
  for (let n: Element | null = el; n; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) < 0.5) return false;
  }
  return true;
};

/**
 * Checks for the frame as it stands now: a frame that shows data must show
 * its stamps, and nothing may spill outside the canvas.
 */
export function frameIssues(stage: HTMLElement, asset: AssetConfig): string[] {
  const out: string[] = [];
  const showsData = [...stage.querySelectorAll('.vp-chart, .vp-card, .vp-lanes, .vp-step, .vp-node')].some(visible);
  if (showsData) {
    const stamps = [...stage.querySelectorAll('[data-vp-stamp]')].filter(visible).map((e) => e.getAttribute('data-vp-stamp'));
    if (asset.sampleData && !stamps.includes('illustrative')) out.push('This frame shows data but no visible "Illustrative data" label.');
    if (asset.claimStatus !== 'live' && !stamps.some((s) => s === asset.claimStatus || s === 'concept' || s === 'internal'))
      out.push(`This frame shows the product story but no visible "${asset.claimStatus}" label.`);
  }
  const box = stage.getBoundingClientRect();
  for (const el of stage.querySelectorAll('.vp-canvas *, .vp-titlecard *, .vp-endcard *')) {
    if (!visible(el) || el.closest('.vp-ticks, .vp-grid-field, .vp-sr-table')) continue;
    const r = el.getBoundingClientRect();
    if (r.right > box.right + 1 || r.bottom > box.bottom + 1 || r.left < box.left - 1 || r.top < box.top - 1) {
      out.push(`Clipped by the canvas edge: ${(el.textContent ?? el.tagName).trim().slice(0, 40)}`);
      break;
    }
  }
  // Body content running into the footer
  for (const area of stage.querySelectorAll<HTMLElement>('.vp-body-area')) {
    if (!visible(area)) continue;
    const limit = area.getBoundingClientRect().bottom + 1;
    for (const el of area.querySelectorAll<HTMLElement>('*')) {
      if (!visible(el) || el.closest('.vp-sr-table') || el instanceof SVGElement) continue;
      if (el.getBoundingClientRect().bottom > limit) {
        out.push(`Runs into the footer: ${(el.textContent ?? el.tagName).trim().slice(0, 40)}`);
        break;
      }
    }
  }
  // Text that overflows its own box (the classic clipped label)
  for (const el of stage.querySelectorAll<HTMLElement>('.vp-title, .vp-display, .vp-lede, .vp-card__title, .vp-lane__name, .vp-step__title')) {
    if (!visible(el)) continue;
    if (el.scrollWidth > el.clientWidth + 2) out.push(`Text overflows its box: ${el.textContent?.trim().slice(0, 40)}`);
  }
  return out;
}
