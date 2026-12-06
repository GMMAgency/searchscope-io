/**
 * Every component and template an asset may name, with where it lives.
 * asset.yaml scene `component` values and composition `uses` lists are
 * checked against this, so a typo or an invented component fails validation
 * instead of rendering something unexpected.
 *
 * Add an entry when you add a component. Asset-local pieces are allowed, but
 * say so, and promote them to components/ once a second asset needs them.
 */
export const REGISTRY: Record<string, { where: string; what: string }> = {
  'title-card': { where: 'components/chrome.ts titleCard()', what: 'Dark title card: grid field, ticked title, mono eyebrow. Doubles as the poster.' },
  'end-card': { where: 'components/chrome.ts endCard()', what: 'Lockup, one line, one CTA, the domain. Holds 3s or more.' },
  canvas: { where: 'components/chrome.ts canvas()', what: 'Running header, body, footer with wordmark and the asset stamps.' },
  'status-label': { where: 'components/chrome.ts status()', what: 'Live, internal workflow, concept or illustrative data.' },
  'source-note': { where: 'components/chrome.ts sourceNote()', what: 'Source, kind of number and period in one line.' },
  'annotated-trend': { where: 'components/chart.ts lineChart()', what: 'Line chart with direct labels, events, thresholds, bands and callouts.' },
  'signal-lanes': { where: 'components/lanes.ts signalLanes()', what: 'Several signals for one subject on one shared time axis.' },
  'signal-card': { where: 'components/cards.ts signalCard()', what: 'A dated observation.' },
  'evidence-card': { where: 'components/cards.ts evidenceCard()', what: 'Source, period, metric and the rows behind it.' },
  'finding-card': { where: 'components/cards.ts findingCard()', what: 'Interpretation with evidence, limits and a next step.' },
  'action-card': { where: 'components/cards.ts actionCard()', what: 'Owner, task, status, acceptance check, next review.' },
  'answer-card': { where: 'components/cards.ts answerCard()', what: 'An observed AI answer with its citations.' },
  'workflow-step': { where: 'components/nodes.ts workflowStep()', what: 'Trigger, processing, decision, handoff or outcome.' },
  'human-review': { where: 'components/nodes.ts workflowStep({ type: "human-review" })', what: 'The judgment step, drawn as the one inverted tile.' },
  'source-node': { where: 'components/nodes.ts sourceNode()', what: 'A data source, live or proposed.' },
  'integration-node': { where: 'components/nodes.ts integrationNode()', what: 'A destination, live or proposed.' },
  connector: { where: 'components/nodes.ts connector()', what: 'Orthogonal line between nodes; dashed when proposed.' },
  // Article graphics (OS01)
  'field-of-view': { where: 'assets/os01-01-field', what: 'Nested frames: each wider frame adds a kind of evidence about one topic.' },
  'page-lens': { where: 'assets/os01-01-lens', what: 'One service page annotated with every kind of evidence about it.' },
  'investigation-workspace': { where: 'assets/os01-02-workspace', what: 'A research workspace: one primary evidence area, question-led fragments, a decision note.' },
  'aligned-evidence': { where: 'assets/os01-02-aligned', what: 'A hero trend with aligned small multiples sharing one selected period.' },
  'task-comparison': { where: 'assets/os01-03-reasoning', what: 'The same task with and without the context that should travel with it.' },
  'evidence-thread': { where: 'assets/os01-04-thread', what: 'One evidence reference that stays attached as work moves from finding to review.' },
  'shared-account': { where: 'assets/os01-05-searchscope', what: 'Product moments on a shared account: foundation, intelligence, analysis, advice, delivery, measurement.' },
  // Asset-local (promote when reused)
  'keyword-table': { where: 'assets/os01-search-evolution/composition.ts', what: 'The old rank-tracker view: keyword, position, page.' },
  'operating-cycle': { where: 'assets/os01-search-evolution/composition.ts', what: 'Observe, understand, connect, act, learn, with status per step.' },
  'rule-note': { where: 'assets/os04-signal-to-action/composition.ts', what: 'The rule a chart applies, stated in one sentence.' },
  // Article graphics (EC01, entity coverage in AI answers)
  'entity-heatmap': { where: 'assets/ec01-heatmap', what: 'Entity scores in AI answers beside each site\'s coverage, sorted by the gap.' },
  'coverage-quadrant': { where: 'assets/ec01-quadrant', what: 'Entities placed by website coverage against presence in AI answers, in four labeled quadrants.' },
  'answer-funnel': { where: 'assets/ec01-funnel', what: 'Appeared, mentioned, relevant, recommended and cited, per brand.' },
  'association-graph': { where: 'assets/ec01-graph', what: 'Buyer question at the center, entities around it, brands joined by the relationship observed.' },
  'citation-flow': { where: 'assets/ec01-sources', what: 'Cited sources to quoted entities to the brand each association went to.' },
  'evidence-layers': { where: 'assets/ec01-layers', what: 'One buyer question read through the answer, citation and website layers.' },
};
