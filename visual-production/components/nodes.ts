/**
 * Schematic nodes for workflows and architecture: data sources, destinations
 * and workflow steps. A connection that exists is a solid line; a proposed one
 * is dashed and says so. A step that needs judgment is a human review step and
 * looks different from automated processing, so no diagram can quietly imply
 * that Searchscope decides on its own.
 */
import { h, s } from '../engine/dom';
import type { ClaimStatus, SourceKind } from '../authoring/schema';
import { SOURCE_KIND } from '../authoring/schema';
import { status } from './chrome';

export type Connection = 'live' | 'internal' | 'proposed';

export function sourceNode(o: { name: string; kind: SourceKind; connection: Connection; detail?: string; ref?: string }) {
  return h(
    'div',
    { class: 'vp-node vp-node--source', 'data-connection': o.connection, 'data-ref': o.ref },
    h('div', { class: 'vp-node__name' }, o.name),
    h('div', { class: 'vp-node__meta' }, h('span', { class: 'vp-card__kind', 'data-kind': o.kind }, h('i', { 'aria-hidden': 'true' }), SOURCE_KIND[o.kind].label), o.detail ? h('span', null, o.detail) : null),
    o.connection === 'proposed' ? h('div', { class: 'vp-node__flag' }, 'Proposed connection') : null,
  );
}

export function integrationNode(o: { name: string; role: string; connection: Connection; ref?: string }) {
  return h(
    'div',
    { class: 'vp-node vp-node--dest', 'data-connection': o.connection, 'data-ref': o.ref },
    h('div', { class: 'vp-node__role' }, o.role),
    h('div', { class: 'vp-node__name' }, o.name),
    o.connection === 'proposed' ? h('div', { class: 'vp-node__flag' }, 'Proposed connection') : null,
  );
}

export type StepType = 'trigger' | 'processing' | 'human-review' | 'decision' | 'handoff' | 'outcome';
const STEP_LABEL: Record<StepType, string> = {
  trigger: 'Trigger',
  processing: 'Processing',
  'human-review': 'Human review',
  decision: 'Decision',
  handoff: 'Handoff',
  outcome: 'Outcome',
};

export function workflowStep(o: { n: number; type: StepType; title: string; detail?: string; claim?: ClaimStatus; ref?: string }) {
  return h(
    'div',
    { class: 'vp-step', 'data-type': o.type, 'data-ref': o.ref },
    h('div', { class: 'vp-step__head' }, h('span', { class: 'vp-step__n' }, String(o.n).padStart(2, '0')), h('span', { class: 'vp-step__type' }, STEP_LABEL[o.type])),
    h('div', { class: 'vp-step__title' }, o.title),
    o.detail ? h('div', { class: 'vp-step__detail' }, o.detail) : null,
    o.claim && o.claim !== 'live' ? h('div', { class: 'vp-step__claim' }, status(o.claim)) : null,
  );
}

/** An orthogonal connector between two points inside a positioned container. */
export function connector(o: { from: [number, number]; to: [number, number]; connection: Connection; width: number; height: number; stroke?: number; via?: 'h' | 'v' }) {
  const [x1, y1] = o.from;
  const [x2, y2] = o.to;
  const d = o.via === 'v' ? `M${x1},${y1} V${(y1 + y2) / 2} H${x2} V${y2}` : `M${x1},${y1} H${(x1 + x2) / 2} V${y2} H${x2}`;
  const sw = o.stroke ?? 1.5;
  const path = s('path', { d, class: 'vp-connector__path', 'stroke-width': sw, ...(o.connection === 'proposed' ? { 'stroke-dasharray': `${sw * 3} ${sw * 3}` } : {}) });
  const head = s('path', { d: `M${x2 - sw * 4},${y2 - sw * 3} L${x2},${y2} L${x2 - sw * 4},${y2 + sw * 3}`, class: 'vp-connector__head', 'stroke-width': sw });
  const svg = s('svg', { class: 'vp-connector', 'data-connection': o.connection, width: o.width, height: o.height, viewBox: `0 0 ${o.width} ${o.height}`, 'aria-hidden': 'true' }, path, head);
  return { svg, path, head };
}
