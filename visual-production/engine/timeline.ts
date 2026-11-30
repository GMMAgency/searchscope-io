/**
 * Deterministic timeline. Every frame is a pure function of time: seek(t)
 * writes the state for t and nothing else, so the studio preview, a scrub,
 * a still and a rendered video frame are always identical. No CSS
 * transitions, no timers, no randomness.
 *
 * The motion grammar (Instrument v1.4, section 13) is built in:
 *   - entrance only: things arrive once, land and hold;
 *   - hard cuts between scenes (windows), no dissolves or wipes;
 *   - one curve, and nothing animates longer than 600ms;
 *   - lint() flags anything that breaks those rules or leaves too little
 *     reading time.
 */
import { dur as D, ease as E, type Ease } from './ease';

export type Prop = 'opacity' | 'x' | 'y' | 'scale' | 'draw' | 'revealX' | 'revealY';
type PropInput = number | [number, number];

interface Tween {
  el: Element;
  prop: Prop;
  from?: number;
  to: number;
  at: number;
  dur: number;
  ease: Ease;
  long?: string;
}
interface Window {
  el: Element;
  from: number;
  to: number;
}
export interface SceneMark {
  id: string;
  start: number;
  end: number;
  /** Time to capture this scene as a still (defaults to just before the cut). */
  still: number;
}

const DEFAULTS: Record<Prop, number> = { opacity: 1, x: 0, y: 0, scale: 1, draw: 1, revealX: 1, revealY: 1 };
const TRANSFORM: Prop[] = ['x', 'y', 'scale'];

export class Timeline {
  readonly scenes: SceneMark[] = [];
  private tweens: Tween[] = [];
  private windows: Window[] = [];
  private tracks = new Map<Element, Map<Prop, Tween[]>>();
  private sorted = false;
  duration = 0;

  /** Declare a scene. Scenes are what the studio jumps between and what stills are cut from. */
  scene(id: string, start: number, length: number, opts: { still?: number } = {}): SceneMark {
    const mark = { id, start, end: start + length, still: opts.still ?? start + length - 0.04 };
    this.scenes.push(mark);
    this.duration = Math.max(this.duration, mark.end);
    return mark;
  }

  /** Show `el` only between `from` and `to`: a hard cut in and out. */
  window(el: Element, from: number, to: number) {
    this.windows.push({ el, from, to });
    return this;
  }

  /**
   * Animate props. A number means "to this value, from wherever it was";
   * a pair means [from, to]. Before its first tween an element holds that
   * tween's starting value, so entrances need no separate "hide" call.
   */
  to(el: Element | null | undefined, props: Partial<Record<Prop, PropInput>>, at: number, opts: { dur?: number; ease?: Ease; long?: string } = {}) {
    if (!el) return this;
    const d = opts.dur ?? D.slow;
    for (const [k, v] of Object.entries(props) as [Prop, PropInput][]) {
      const [from, to] = Array.isArray(v) ? v : [undefined, v];
      const tw: Tween = { el, prop: k, from, to, at, dur: d, ease: opts.ease ?? E.out, long: opts.long };
      this.tweens.push(tw);
      let m = this.tracks.get(el);
      if (!m) this.tracks.set(el, (m = new Map()));
      const list = m.get(k) ?? [];
      list.push(tw);
      m.set(k, list);
      if (k === 'draw' && typeof SVGGeometryElement !== 'undefined' && el instanceof SVGGeometryElement) el.setAttribute('pathLength', '1');
    }
    this.sorted = false;
    this.duration = Math.max(this.duration, at + d);
    return this;
  }

  /** The standard entrance: a 280ms fade with a small rise. Type appears in one move. */
  enter(el: Element | null | undefined, at: number, opts: { rise?: number; dur?: number } = {}) {
    const rise = opts.rise ?? 10;
    return this.to(el, rise ? { opacity: [0, 1], y: [rise, 0] } : { opacity: [0, 1] }, at, { dur: opts.dur ?? D.std });
  }

  /** Draw a stroke once (solid paths), 600ms on the house curve. */
  draw(el: Element | null | undefined, at: number, d = D.slow) {
    return this.to(el, { draw: [0, 1] }, at, { dur: d });
  }

  /** Reveal left to right with a clip (works for dashed lines, markers, groups). */
  reveal(el: Element | null | undefined, at: number, d = D.slow) {
    return this.to(el, { revealX: [0, 1] }, at, { dur: d });
  }

  /** Shift attention: dim the context to `level`, keep the subject at full strength. */
  focus(subject: Element[], context: Element[], at: number, level = 0.3) {
    for (const el of context) this.to(el, { opacity: level }, at, { dur: D.std });
    for (const el of subject) this.to(el, { opacity: 1 }, at, { dur: D.std });
    return this;
  }

  private sort() {
    if (this.sorted) return;
    for (const m of this.tracks.values()) for (const list of m.values()) list.sort((a, b) => a.at - b.at);
    this.sorted = true;
  }

  private valueAt(list: Tween[], t: number, prop: Prop): number {
    let prevTo: number = list[0].from ?? DEFAULTS[prop];
    if (t < list[0].at) return prevTo;
    for (let i = 0; i < list.length; i++) {
      const tw = list[i];
      const from = tw.from ?? prevTo;
      if (t < tw.at) return prevTo;
      if (t < tw.at + tw.dur && tw.dur > 0) {
        const p = tw.ease((t - tw.at) / tw.dur);
        return from + (tw.to - from) * p;
      }
      prevTo = tw.to;
    }
    return prevTo;
  }

  /** Write the state at time t (seconds). */
  seek(t: number) {
    this.sort();
    // Hard cuts. An element with windows is visible only inside one of them.
    const vis = new Map<Element, boolean>();
    for (const w of this.windows) vis.set(w.el, (vis.get(w.el) ?? false) || (t >= w.from && t < w.to));
    for (const [el, v] of vis) (el as HTMLElement).style.visibility = v ? '' : 'hidden';

    for (const [el, m] of this.tracks) {
      const st = (el as HTMLElement).style;
      const val = (p: Prop) => (m.has(p) ? this.valueAt(m.get(p)!, t, p) : DEFAULTS[p]);
      if (m.has('opacity')) st.opacity = String(round(val('opacity')));
      if (TRANSFORM.some((p) => m.has(p))) {
        const x = val('x'), y = val('y'), sc = val('scale');
        st.transform = `translate(${round(x)}px, ${round(y)}px)${sc !== 1 ? ` scale(${round(sc)})` : ''}`;
        if (m.has('scale')) st.transformOrigin = st.transformOrigin || 'center';
      }
      if (m.has('draw')) {
        const v = val('draw');
        st.strokeDasharray = '1 1';
        st.strokeDashoffset = String(round(1 - v));
      }
      if (m.has('revealX') || m.has('revealY')) {
        const rx = val('revealX'), ry = val('revealY');
        // revealX: left to right. revealY: top to bottom.
        st.clipPath = rx >= 1 && ry >= 1 ? '' : `inset(0 ${round((1 - rx) * 100)}% ${round((1 - ry) * 100)}% 0)`;
      }
    }
  }

  /** The scene that contains t. */
  sceneAt(t: number): SceneMark | undefined {
    return this.scenes.find((s) => t >= s.start && t < s.end) ?? this.scenes[this.scenes.length - 1];
  }

  /**
   * Motion and reading-time checks. Returns human-readable warnings; the
   * studio shows them and `npm run validate` fails on them.
   */
  lint(): string[] {
    this.sort();
    const out: string[] = [];
    for (const tw of this.tweens) {
      if (tw.dur > D.slow + 1e-6 && !tw.long) out.push(`${describe(tw.el)} moves for ${tw.dur.toFixed(2)}s at ${tw.at.toFixed(2)}s; the limit is 0.6s.`);
    }
    // Too many things starting at once.
    const starts = [...this.tweens].filter((t) => t.prop !== 'opacity' || (t.from ?? 1) === 0).sort((a, b) => a.at - b.at);
    for (let i = 0; i < starts.length; i++) {
      const els = new Set<Element>();
      for (let j = i; j < starts.length && starts[j].at - starts[i].at < 0.12; j++) els.add(topMover(starts[j].el, starts));
      if (els.size > 4) {
        out.push(`${els.size} separate elements start moving together at ${starts[i].at.toFixed(2)}s; keep it to a few.`);
        i += els.size;
      }
    }
    // Reading time: text must sit still long enough to read before it is cut.
    // An element is readable once its entrance ends. Later focus changes
    // (dimming and restoring) don't restart the clock.
    const settled = new Map<Element, number>();
    for (const tw of [...this.tweens].sort((a, b) => a.at - b.at)) {
      const prev = settled.get(tw.el);
      if (prev === undefined) settled.set(tw.el, tw.at + tw.dur);
      else if (tw.at <= prev + 1e-6) settled.set(tw.el, Math.max(prev, tw.at + tw.dur));
    }
    for (const [el, at] of settled) {
      const words = readableText(el).split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
      if (words < 3) continue;
      const until = this.visibleUntil(el, at);
      const need = words / 3.3 + 0.6;
      if (until - at + 1e-6 < need) out.push(`"${snippet(el)}" is readable for ${(until - at).toFixed(1)}s; ${words} words need about ${need.toFixed(1)}s.`);
    }
    const last = this.scenes[this.scenes.length - 1];
    if (last) {
      const lastMove = Math.max(0, ...this.tweens.filter((t) => t.at >= last.start).map((t) => t.at + t.dur));
      if (last.end - lastMove < 3) out.push(`The final frame holds for ${(last.end - lastMove).toFixed(1)}s; hold it at least 3s.`);
    }
    return out;
  }

  private visibleUntil(el: Element, at: number): number {
    let end = this.duration;
    for (let n: Element | null = el; n; n = n.parentElement) {
      const ws = this.windows.filter((w) => w.el === n && at >= w.from - 1e-6 && at < w.to + 1e-6);
      for (const w of ws) end = Math.min(end, w.to);
    }
    return end;
  }
}

/** Sentence text only: eyebrows, labels, status tags and axis ticks are glanced at, not read. */
const GLANCE = '.vp-eyebrow, .vp-label, .vp-card__head, .vp-card__k, .vp-lane__kind, .vp-status, .vp-note, .vp-chart text, [aria-hidden="true"]';
function readableText(el: Element): string {
  if (typeof el.cloneNode !== 'function') return (el.textContent ?? '').trim();
  if (el.matches?.(GLANCE)) return '';
  const clone = el.cloneNode(true) as Element;
  clone.querySelectorAll(GLANCE).forEach((n) => n.remove());
  return (clone.textContent ?? '').trim();
}

function round(n: number) {
  return Math.round(n * 1000) / 1000;
}
function snippet(el: Element) {
  const t = (el.textContent ?? '').trim().replace(/\s+/g, ' ');
  return t.length > 48 ? `${t.slice(0, 45)}...` : t;
}
function describe(el: Element) {
  const id = el.getAttribute('data-vp') ?? el.getAttribute('class')?.split(' ')[0] ?? (el.tagName ?? 'element').toLowerCase();
  return `<${id}>`;
}
/** Treat children moving with their animated parent as one move. */
function topMover(el: Element, all: { el: Element }[]) {
  let top = el;
  for (let n = el.parentElement; n; n = n.parentElement) if (all.some((t) => t.el === n)) top = n;
  return top;
}
