/**
 * Search-specific cards. Each one is a real object from the work (an
 * observation, its evidence, a reading of it, the task that follows), drawn
 * with the same anatomy so they can travel from a chart to a task board and
 * still be recognisably the same thing.
 */
import { h, type Child } from '../engine/dom';
import type { SourceKind } from '../authoring/schema';
import { SOURCE_KIND } from '../authoring/schema';
import { delta, status, type Dir, type Tone, type StatusKind } from './chrome';

interface CardBase {
  /** Stable id: the same signal keeps its id (and look) across scenes. */
  ref?: string;
  status?: StatusKind;
}

function frame(kind: string, eyebrowText: string, ref: string | undefined, st: StatusKind | undefined, ...children: Child[]) {
  return h(
    'article',
    { class: ['vp-card', `vp-card--${kind}`], 'data-ref': ref },
    h('header', { class: 'vp-card__head' }, h('span', { class: 'vp-card__eyebrow' }, eyebrowText), ref ? h('span', { class: 'vp-card__ref' }, ref) : null),
    ...children,
    st ? h('footer', { class: 'vp-card__foot' }, status(st)) : null,
  );
}

/** A dated observation: a ranking change, a visibility move, a new finding. */
export function signalCard(o: CardBase & { date: string; subject: string; text: string; figure?: { text: string; tone: Tone }; kind: SourceKind }) {
  return frame(
    'signal',
    `Signal · ${o.date}`,
    o.ref,
    o.status,
    h('h3', { class: 'vp-card__title' }, o.subject),
    o.figure ? h('div', { class: 'vp-card__figure' }, delta(o.figure.text, o.figure.tone)) : null,
    h('p', { class: 'vp-card__text' }, o.text),
    h('div', { class: 'vp-card__kind', 'data-kind': o.kind }, h('i', { 'aria-hidden': 'true' }), SOURCE_KIND[o.kind].label),
  );
}

/** Source, period, metric, affected pages and the rows that back it up. */
export function evidenceCard(
  o: CardBase & {
    source: string;
    kind: SourceKind;
    title: string;
    period: string;
    columns?: [string, string, string];
    rows?: [string, string, string | { text: string; tone: Tone; dir?: Dir }][];
    pages?: string[];
    note?: string;
  },
) {
  return frame(
    'evidence',
    `Evidence · ${o.source}`,
    o.ref,
    o.status,
    h('h3', { class: 'vp-card__title' }, o.title),
    h('div', { class: 'vp-card__meta' }, h('span', { class: 'vp-card__kind', 'data-kind': o.kind }, h('i', { 'aria-hidden': 'true' }), SOURCE_KIND[o.kind].label), h('span', null, o.period)),
    o.rows
      ? h(
          'table',
          { class: 'vp-card__table' },
          o.columns ? h('thead', null, h('tr', null, o.columns.map((c) => h('th', { scope: 'col' }, c)))) : null,
          h(
            'tbody',
            null,
            o.rows.map(([a, b, c]) => h('tr', null, h('td', null, a), h('td', null, b), h('td', null, typeof c === 'string' ? c : delta(c.text, c.tone, c.dir)))),
          ),
        )
      : null,
    o.pages ? h('ul', { class: 'vp-card__pages' }, o.pages.map((p) => h('li', null, p))) : null,
    o.note ? h('p', { class: 'vp-card__note' }, o.note) : null,
  );
}

/** An interpretation with its evidence, its limits and a next step. */
export function findingCard(
  o: CardBase & {
    subject: string;
    headline: string;
    evidence: { text: string; kind: SourceKind; figure?: { text: string; tone: Tone; dir?: Dir } }[];
    limits?: string;
    next: string;
  },
) {
  return frame(
    'finding',
    `Finding · ${o.subject}`,
    o.ref,
    o.status,
    h('h3', { class: 'vp-card__title vp-card__title--lg' }, o.headline),
    h(
      'ul',
      { class: 'vp-card__evidence' },
      o.evidence.map((e) =>
        h('li', null, h('span', { class: 'vp-card__kind', 'data-kind': e.kind }, h('i', { 'aria-hidden': 'true' })), h('span', { class: 'vp-card__ev-text' }, e.text), e.figure ? delta(e.figure.text, e.figure.tone, e.figure.dir) : null),
      ),
    ),
    o.limits ? h('p', { class: 'vp-card__limits' }, h('span', { class: 'vp-card__k' }, 'Limits'), o.limits) : null,
    h('p', { class: 'vp-card__next' }, h('span', { class: 'vp-card__k' }, 'Next'), o.next),
  );
}

/** Owner, work item, status, acceptance check, next review. */
export function actionCard(o: CardBase & { team: string; task: string; owner: string; state: string; accept: string; review: string }) {
  return frame(
    'action',
    `Task · ${o.team}`,
    o.ref,
    o.status,
    h('h3', { class: 'vp-card__title' }, o.task),
    h(
      'dl',
      { class: 'vp-card__kv' },
      h('dt', null, 'Owner'),
      h('dd', null, o.owner),
      h('dt', null, 'Status'),
      h('dd', null, h('span', { class: 'vp-card__state' }, o.state)),
      h('dt', null, 'Done when'),
      h('dd', null, o.accept),
      h('dt', null, 'Review'),
      h('dd', null, o.review),
    ),
  );
}

/** An AI answer as observed: engine, prompt, run date, what it said, who it cited. */
export function answerCard(o: CardBase & { engine: string; prompt: string; run: string; excerpt: string; cited: { domain: string; you?: boolean }[]; verification: string }) {
  return frame(
    'answer',
    `AI answer · ${o.engine}`,
    o.ref,
    o.status,
    h('p', { class: 'vp-card__prompt' }, h('span', { class: 'vp-card__k' }, 'Prompt'), o.prompt),
    h('blockquote', { class: 'vp-card__excerpt' }, o.excerpt),
    h('ul', { class: 'vp-card__cites' }, o.cited.map((c) => h('li', { 'data-you': c.you ? '' : undefined }, c.domain))),
    h('div', { class: 'vp-card__meta' }, h('span', { class: 'vp-card__kind', 'data-kind': 'observed' }, h('i', { 'aria-hidden': 'true' }), `Observed · run ${o.run}`), h('span', null, o.verification)),
  );
}
