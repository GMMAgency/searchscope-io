import type { Timeline } from './timeline';
import type { BuildContext } from './types';

export interface Span {
  start: number;
  end: number;
  dur: number;
  /** Time relative to the scene start. */
  at: (offset: number) => number;
}

/**
 * Lay scenes end to end. Durations come from asset.yaml when set, so an
 * editor can retime a scene without touching the composition.
 */
export function sequence(tl: Timeline, ctx: BuildContext<unknown>, list: [string, number][]): Record<string, Span> {
  let t = 0;
  const out: Record<string, Span> = {};
  for (const [id, fallback] of list) {
    const dur = ctx.sceneDur(id, fallback);
    const start = t;
    tl.scene(id, start, dur);
    out[id] = { start, end: start + dur, dur, at: (o) => start + o };
    t += dur;
  }
  return out;
}
