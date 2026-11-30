/**
 * Direction board. Everything on it is the real system: compositions are
 * mounted from assets/, components come from components/, colours and type
 * from the tokens. If the board looks right, the outputs look right.
 */
import './styles';
import './board.css';
import { h, s } from '../engine/dom';
import { loadAsset } from './assets';
import { mount, loadFonts } from '../engine/stage';
import { signalCard, evidenceCard, findingCard, actionCard, answerCard } from '../components/cards';
import { workflowStep, sourceNode, integrationNode } from '../components/nodes';
import { status, delta, eyebrow, title, lede } from '../components/chrome';
import { lockup } from '../components/brand';

declare global {
  interface Window {
    __board: { ready: Promise<boolean> };
  }
}

const root = document.getElementById('board')!;

/** Mount an asset variant and scale it to a target width. */
const staging = h('div', { style: { position: 'absolute', left: '-99999px', top: '0' } });
document.body.append(staging);

async function still(assetId: string, variant: string, width: number, at?: number) {
  const holder = h('div', { class: 'board-still' });
  const inner = h('div', { class: 'board-still__inner' });
  holder.append(inner);
  staging.append(holder);
  const entry = await loadAsset(assetId);
  const m = await mount(inner, entry, variant);
  if (at !== undefined) m.seek(at);
  else if (m.built.timeline) m.seek(m.duration);
  const k = width / m.preset.width;
  inner.style.transform = `scale(${k})`;
  holder.style.width = `${width}px`;
  holder.style.height = `${m.preset.height * k}px`;
  return { holder, m };
}

/** A specimen surface in one mode and canvas scale. */
const surface = (mode: 'light' | 'dark', scale: 'web' | 'film' | 'social', cls: string, ...children: Node[]) =>
  h('div', { class: ['vp-stage', 'board-surface', cls], 'data-mode': mode, 'data-scale': scale }, ...children);

const section = (n: string, heading: string, intro: string, ...children: Node[]) =>
  h('section', { class: 'board-section' }, h('header', { class: 'board-section__head' }, h('span', { class: 'board-n' }, n), h('h2', null, heading), h('p', null, intro)), ...children);

function lineKey(kind: 'measured' | 'third-party' | 'estimated' | 'observed' | 'crawl', name: string, use: string) {
  const w = 120;
  const g = s('svg', { width: w, height: 24, viewBox: `0 0 ${w} 24`, class: 'board-key__svg' });
  if (kind === 'measured') g.append(s('path', { d: `M2,12 H${w - 2}`, stroke: 'var(--ink)', 'stroke-width': 2.5, 'stroke-linecap': 'round' }));
  if (kind === 'third-party') g.append(s('path', { d: `M2,12 H${w - 2}`, stroke: 'var(--blue)', 'stroke-width': 2.5, 'stroke-linecap': 'round' }));
  if (kind === 'estimated') g.append(s('path', { d: `M2,12 H${w - 2}`, stroke: 'var(--ink)', 'stroke-width': 2.5, 'stroke-dasharray': '7 6', 'stroke-linecap': 'round' }));
  if (kind === 'observed') for (let x = 6; x < w; x += 16) g.append(s('circle', { cx: x, cy: 12, r: 3.4, fill: 'var(--ink)' }));
  if (kind === 'crawl') {
    g.append(s('path', { d: `M2,12 H${w - 2}`, stroke: 'var(--border)', 'stroke-width': 1 }));
    g.append(s('rect', { x: 30, y: 8, width: 8, height: 8, fill: 'var(--faint)' }), s('rect', { x: 84, y: 7, width: 10, height: 10, fill: 'var(--ink)' }));
  }
  return h('li', { class: 'board-key' }, g, h('div', null, h('strong', null, name), h('span', null, use)));
}

async function build() {
  await loadFonts();
  const os01 = await still('os01-search-evolution', 'video-landscape', 1000, 35.4);
  const os04 = await still('os04-signal-to-action', 'social-portrait', 448);

  // OS01 filmstrip from the real timeline
  const entry = await loadAsset('os01-search-evolution');
  const strip = h('div', { class: 'board-strip' });
  const tmp = h('div');
  staging.append(tmp);
  const probe = await mount(tmp, entry, 'video-landscape');
  const scenes = probe.built.timeline!.scenes;
  for (const sc of scenes) {
    const f = await still('os01-search-evolution', 'video-landscape', 352, sc.still);
    strip.append(h('figure', { class: 'board-frame' }, f.holder, h('figcaption', null, h('span', null, sc.id), ` ${sc.start.toFixed(1)}s`)));
  }

  const cards = [
    signalCard({ ref: 'SIG-0412', date: '12 Aug', subject: 'Category template changed', text: 'The FAQ and size guide were removed from /jackets/waterproof.', kind: 'crawl' }),
    evidenceCard({
      ref: 'EV-0219',
      source: 'Third-party rankings',
      kind: 'third-party',
      title: 'Fellside Gear gained on 4 tracked keywords',
      period: 'Wk 11 to wk 15',
      columns: ['Keyword', 'Was', 'Now'],
      rows: [
        ['trail running shoes', '9', { text: '3', tone: 'weak', dir: 'up' }],
        ['womens trail shoes', '12', { text: '5', tone: 'weak', dir: 'up' }],
        ['waterproof trail shoes', '8', { text: '4', tone: 'weak', dir: 'up' }],
      ],
    }),
    findingCard({
      ref: 'FND-0088',
      subject: 'Trail running shoes',
      headline: 'A rival gained 8 points and held it for 3 weeks.',
      evidence: [
        { text: 'Visibility above baseline', kind: 'third-party', figure: { text: '8.5 pts', tone: 'weak', dir: 'up' } },
        { text: 'Our clicks on the cluster', kind: 'measured', figure: { text: '11%', tone: 'fall' } },
      ],
      limits: 'Shows the change, not why.',
      next: 'Compare their pages with ours.',
    }),
    actionCard({ ref: 'TSK-1031', team: 'Content', task: 'Compare Fellside’s trail shoe pages with ours', owner: 'Content lead', state: 'To do', accept: 'Gaps listed, brief drafted', review: 'In 2 weeks, against wk 15', status: 'concept' }),
    answerCard({
      ref: 'RUN-5520',
      engine: 'Sampled engine',
      prompt: 'best waterproof jacket for hiking',
      run: '3 Nov',
      excerpt: 'Fellside Gear’s Ridgeline shell is a strong pick for wet hikes, with taped seams and a hood that fits over a helmet.',
      cited: [{ domain: 'fellsidegear.example' }, { domain: 'outdoorreview.example' }, { domain: 'northwind.example', you: true }],
      verification: 'Claim checked: yes',
    }),
  ];

  const steps = [
    workflowStep({ n: 1, type: 'trigger', title: 'Rule fires on a cluster', detail: '5+ pts for 3 weeks' }),
    workflowStep({ n: 2, type: 'processing', title: 'Evidence brief assembled', detail: 'Rankings, pages, dates' }),
    workflowStep({ n: 3, type: 'human-review', title: 'A strategist decides', detail: 'Act, watch or dismiss' }),
    workflowStep({ n: 4, type: 'handoff', title: 'Task sent to the board', detail: 'Owner and review date', claim: 'concept' }),
    workflowStep({ n: 5, type: 'outcome', title: 'Measured at review', detail: 'Before and after, not proof' }),
  ];

  const nodes = [
    sourceNode({ name: 'Search data', kind: 'measured', connection: 'live', detail: 'Google Search Console' }),
    sourceNode({ name: 'Site crawl', kind: 'crawl', connection: 'live' }),
    sourceNode({ name: 'AI answers', kind: 'observed', connection: 'live', detail: 'Sampled runs' }),
    integrationNode({ name: 'Task board', role: 'Destination', connection: 'proposed' }),
    integrationNode({ name: 'Data warehouse', role: 'Destination', connection: 'proposed' }),
  ];

  const typeFilm = surface(
    'dark',
    'film',
    'board-type',
    eyebrow('05 · Site changes'),
    title('On 12 August, the category template changed.'),
    lede('Display in Geist 600, sentences in Inter, labels and numbers in Geist Mono. Sizes are set so a 16:9 frame still reads on a phone.'),
    h('div', { class: 'board-type__row' }, delta('18% since July', 'fall'), delta('13% since July', 'rise'), delta('6.6 pts since July', 'weak', 'up'), delta('3.9 to 4.1', 'flat')),
  );

  const palette = h(
    'ul',
    { class: 'board-palette' },
    ...[
      ['--ink', 'Ink', 'Chrome, type, the subject series'],
      ['--emerald', 'Rising', 'Up, good, improving'],
      ['--rose', 'Falling', 'Down, critical, losing'],
      ['--amber', 'At risk', 'Weak, a rival gaining, a flag'],
      ['--blue', 'Second series', 'A rival, a comparison'],
      ['--flat', 'Flat', 'No change'],
    ].map(([v, n, u]) => h('li', null, h('i', { style: { background: `var(${v})` } }), h('strong', null, n), h('span', null, u))),
  );

  root.append(
    h(
      'div',
      { class: ['vp-stage', 'board'], 'data-mode': 'light', 'data-scale': 'web' },
      h(
        'header',
        { class: 'board-head' },
        h('div', null, h('p', { class: 'board-eyebrow' }, 'Searchscope visual production · direction board v0.1 · 27 Nov 2026'), h('h1', null, 'Schematics that explain, labels that travel, motion that lands and holds.')),
        lockup(28),
      ),
      h(
        'p',
        { class: 'board-intro' },
        'Built from Instrument v1.4 tokens in the website repo. Every frame below is rendered live from the same compositions the renderer exports, so this board is the output, not a mock-up of it.',
      ),
      section(
        '01',
        'Two stills, two formats',
        'OS01 as a 16:9 film frame in dark mode, and OS04 as a 4:5 LinkedIn slide in light mode. Same components, same rules, recomposed for each canvas.',
        h(
          'div',
          { class: 'board-stills' },
          h('figure', null, os01.holder, h('figcaption', null, h('strong', null, 'OS01 · Search is evolving'), ' 1920×1080, dark. One topic across six signals on one timeline. The 12 Aug marker runs through every lane: the relationship is alignment in time, not lines between logos.')),
          h('figure', null, os04.holder, h('figcaption', null, h('strong', null, 'OS04 · Signal to action'), ' 1080×1350, light. Each cluster is indexed to its own baseline, so one threshold line shows the rule. The one-week spike teaches when not to act.')),
        ),
      ),
      section(
        '02',
        'The rules the system follows',
        'These come from the brief and the design system, and the components enforce them so a new asset can’t quietly break them.',
        h(
          'ol',
          { class: 'board-rules' },
          ...[
            ['One idea per frame.', 'The title states the point; the visual proves it.'],
            ['Colour means something.', 'Ink and paper everywhere. Hue only in data: green rising, red falling, amber at risk, blue a rival.'],
            ['Line style says what kind of number it is.', 'Solid is measured, dashed is estimated, dots are sampled observations, squares are dated events.'],
            ['Labels travel with the picture.', 'Illustrative data and concept status print on the frame. The renderer refuses a data frame without them.'],
            ['Schematics before screenshots.', 'Draw the relationship. Use real product UI only to show something live.'],
            ['Motion is entrance only.', 'Things arrive once, land and hold. Hard cuts, nothing over 600ms, timed for reading.'],
          ].map(([a, b]) => h('li', null, h('strong', null, a), ' ', b)),
        ),
      ),
      section(
        '03',
        'Honesty, encoded',
        'What kind of number it is, and what we can claim about it, are drawn the same way in every chart, card and export.',
        h(
          'div',
          { class: 'board-honesty' },
          h('ul', { class: 'board-keys' }, lineKey('measured', 'Measured', 'Search data, GA4'), lineKey('third-party', 'Third-party', 'Tracked rival rankings'), lineKey('estimated', 'Estimated', 'Search volume, demand'), lineKey('observed', 'Observed', 'Sampled AI answer runs'), lineKey('crawl', 'Dated event', 'Crawl changes, releases')),
          h(
            'div',
            { class: 'board-statuses' },
            surface('light', 'social', 'board-status', status('live'), status('internal'), status('concept'), status('illustrative')),
            surface('dark', 'social', 'board-status', status('live'), status('internal'), status('concept'), status('illustrative')),
          ),
        ),
      ),
      section(
        '04',
        'The search components',
        'Signal, evidence, finding, task and AI answer: the real objects of the work, with stable ids so the same one can travel from a chart to a task board.',
        surface('light', 'web', 'board-cards', ...cards.map((c) => c.cloneNode(true) as HTMLElement)),
        surface('dark', 'web', 'board-cards', ...cards),
      ),
      section(
        '05',
        'Workflows and connections',
        'The human decision is the one inverted tile. A proposed connection is dashed and says so, so no diagram implies a feature that isn’t live.',
        surface('light', 'web', 'board-flow', ...steps),
        surface('light', 'web', 'board-nodes', ...nodes),
      ),
      section('06', 'Type and colour at canvas scale', 'The film and social scales are larger than the web scale so frames still read at phone size.', h('div', { class: 'board-typepal' }, typeFilm, palette)),
      section('07', 'OS01 in motion', 'Every scene of the 60-second film at its hold frame, straight from the timeline. Hard cuts between scenes, one move at a time within them.', strip),
    ),
  );
  return true;
}

window.__board = { ready: build() };
