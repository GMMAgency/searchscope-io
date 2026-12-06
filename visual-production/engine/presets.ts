/**
 * Export presets (brief section 11, Instrument v1.4 sections 12 and 13).
 * Starting points, not platform rules: an asset can override width/height.
 */

export type Scale = 'film' | 'social' | 'web';
export type Kind = 'video' | 'still' | 'carousel' | 'interactive' | 'print';

export interface Preset {
  id: string;
  label: string;
  kind: Kind;
  width: number;
  height: number;
  scale: Scale;
  fps?: number;
  /** Areas platform UI covers; compositions keep text out of them. */
  safe: { top: number; right: number; bottom: number; left: number };
}

const m = (n: number) => ({ top: n, right: n, bottom: n, left: n });

export const PRESETS: Record<string, Preset> = {
  // Static-first article graphics. Height 0 means "as tall as the content".
  // 864px is the live blog's article column (.post max-width); 358px is a
  // 390px phone minus the page gutters.
  article: { id: 'article', label: 'Article graphic (864px column)', kind: 'still', width: 864, height: 0, scale: 'web', safe: m(0) },
  'article-mobile': { id: 'article-mobile', label: 'Article graphic, phone (358px)', kind: 'still', width: 358, height: 0, scale: 'web', safe: m(0) },
  // The same 864px column, as a looping video for the blog (it builds, holds,
  // then restarts). Height 0 again means "as tall as the content".
  'article-motion': { id: 'article-motion', label: 'Article graphic, looping video (864px column)', kind: 'video', width: 864, height: 0, fps: 30, scale: 'web', safe: m(0) },
  'video-landscape': { id: 'video-landscape', label: 'Video 16:9 (YouTube, LinkedIn, web)', kind: 'video', width: 1920, height: 1080, fps: 30, scale: 'film', safe: { top: 88, right: 112, bottom: 88, left: 112 } },
  'video-portrait': { id: 'video-portrait', label: 'Vertical 9:16 (Shorts, Reels)', kind: 'video', width: 1080, height: 1920, fps: 30, scale: 'social', safe: { top: 250, right: 80, bottom: 320, left: 80 } },
  'video-social': { id: 'video-social', label: 'Social cut 4:5 (LinkedIn feed video)', kind: 'video', width: 1080, height: 1350, fps: 30, scale: 'social', safe: m(80) },
  'social-portrait': { id: 'social-portrait', label: 'LinkedIn post 4:5', kind: 'still', width: 1080, height: 1350, scale: 'social', safe: m(80) },
  'social-square': { id: 'social-square', label: 'LinkedIn square 1:1', kind: 'still', width: 1080, height: 1080, scale: 'social', safe: m(80) },
  'carousel-portrait': { id: 'carousel-portrait', label: 'LinkedIn carousel 4:5 (PNGs + PDF)', kind: 'carousel', width: 1080, height: 1350, scale: 'social', safe: m(80) },
  'web-still': { id: 'web-still', label: 'Article still 16:9', kind: 'still', width: 1600, height: 900, scale: 'web', safe: m(48) },
  'web-diagram': { id: 'web-diagram', label: 'Article diagram (responsive, rendered at 864 wide)', kind: 'still', width: 864, height: 640, scale: 'web', safe: m(0) },
  'web-responsive': { id: 'web-responsive', label: 'Interactive embed (responsive)', kind: 'interactive', width: 864, height: 720, scale: 'web', safe: m(0) },
  poster: { id: 'poster', label: 'Poster frame', kind: 'still', width: 1280, height: 720, scale: 'film', safe: m(64) },
  'print-a4': { id: 'print-a4', label: 'A4 resource', kind: 'print', width: 794, height: 1123, scale: 'web', safe: { top: 68, right: 76, bottom: 83, left: 76 } },
};

export const PRESET_IDS = Object.keys(PRESETS) as [string, ...string[]];
