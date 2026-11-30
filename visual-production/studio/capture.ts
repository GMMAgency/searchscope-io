/**
 * The page the renderer drives. It mounts one variant at 1:1 and exposes a
 * small API on window.__vp. Nothing here animates by itself: the renderer
 * calls seek(t) for every frame.
 */
import './styles';
import { loadAsset } from './assets';
import { mount } from '../engine/stage';

interface CaptureApi {
  ready: Promise<boolean>;
  error?: string;
  width?: number;
  height?: number;
  fps?: number;
  kind?: string;
  duration?: number;
  scenes?: { id: string; start: number; end: number; still: number }[];
  slides?: number;
  seek?: (t: number) => void;
  slide?: (i: number) => void;
  issues?: () => string[];
  lint?: () => string[];
}

declare global {
  interface Window {
    __vp: CaptureApi;
  }
}

const q = new URLSearchParams(location.search);
const api = {} as CaptureApi;
window.__vp = api;
api.ready = (async () => {
  try {
    const entry = await loadAsset(q.get('asset') ?? '');
    const host = document.getElementById('host')!;
    const m = await mount(host, entry, q.get('variant') ?? '', { mode: (q.get('mode') as 'light' | 'dark' | null) ?? undefined });
    const slides = m.built.slides ?? [];
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    Object.assign(api, {
      width: m.preset.width,
      height: m.preset.height || Math.ceil(m.stage.getBoundingClientRect().height),
      fps: m.preset.fps ?? 30,
      kind: m.preset.kind,
      duration: m.duration,
      scenes: m.built.timeline?.scenes ?? [],
      slides: slides.length,
      seek: (t: number) => m.seek(t),
      slide: (i: number) => slides.forEach((el, j) => (el.style.visibility = i === j ? '' : 'hidden')),
      issues: () => m.issues(),
      lint: () => m.built.timeline?.lint() ?? [],
    });
    if (slides.length) api.slide!(0);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return true;
  } catch (e) {
    api.error = e instanceof Error ? e.message : String(e);
    return false;
  }
})();
