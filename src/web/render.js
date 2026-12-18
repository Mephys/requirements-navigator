import {
  entries,
  children,
  available,
  viewsFor,
  sections,
  move,
  transitions,
  decisions,
  describe,
} from '../model/navigation.js'
export { render, icon, outline }

const glyphs = {
  people: 'M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21a7 6 0 0 1 14 0m0-16a4 4 0 0 1 0 7m2 3q4 1 4 6',
  features: 'M5 5v12q0 2 2 2h9M5 12h11M3 2h4v4H3z M16 10h5v4h-5z M16 17h5v4h-5z',
  states:
    'M8 5h9a3 3 0 0 1 3 3v5m-3-3 3 3 3-3M16 19H7a3 3 0 0 1-3-3v-5m-3 3 3-3 3 3 M8 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  actions: 'M5 3l15 10-7 1-3 7z',
  decisions: 'M12 2l5 5-5 5-5-5zM7 7H4v10m13-10h3v10M1 17h6v5H1zM17 17h6v5h-6z',
  note: 'M8 18H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-5l-6 4zM8 10h8m-4-4v8',
  sketch: 'M3 4h18v16H3zM3 9h18M10 9v11',
  arrow: 'M9 5l7 7-7 7',
  up: 'M14 5l-7 7 7 7',
  collapse: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  loop: 'M8 5H5v-3M5 5a9 9 0 1 1-1 12M5 5v5h5',
  requirement: 'M5 2h10l4 4v16H5zM9 11h6M9 15h5',
  home: 'M3 11l9-8 9 8v10h-6v-7H9v7H3z',
  reference: 'M3 4h6q3 0 3 3 0-3 3-3h6v15h-6q-3 0-3 2 0-2-3-2H3zM12 7v14',
}
const icon = (k) =>
  `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${glyphs[k]}"/></svg>`
const esc = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const current = (active) => (active ? ' aria-current="true"' : '')
const button = (kind, value, html, css = '', active = false) =>
  `<button class="${css}" data-go="${kind}" data-key="${esc(value)}"${current(active)}>${html}</button>`
const link = (kind, k, title, glyph, active = false) =>
  button(kind, k, `${icon(glyph)}<span>${esc(title)}</span>`, 'link', active)
const nested = (items) =>
  items.length ? `<ul class="tree">${items.map((item) => `<li>${item}</li>`).join('')}</ul>` : ''
const muted = (title) => `<div class="eyebrow">${esc(title)}</div>`
const empty = (message) => `<p class="empty">${esc(message)}</p>`
function annotation(p, title, file, extra = {}) {
  const metadata = {
    ...p,
    workspace: 'requirements-navigator',
    file,
    ...extra,
  }
  delete metadata.stamp
  return ` oai-annotatable="${esc(title)}" oai-annotation-metadata="${esc(JSON.stringify(metadata))}"`
}
function sketchPart(part, p, file) {
  const tagged =
    part.name || part.target
      ? annotation(p, part.name || part.text || part.target, file, { target: part.target, element: part.name })
      : ''
  return `<div class="s-${part.type}"${tagged}>${esc(part.text)}${(part.children || []).map((child) => sketchPart(child, p, file)).join('')}</div>`
}
function sketch(p, name, part, file) {
  return `<figure id="wireframe"${annotation(p, part.name || 'Wireframe', file, { sketch: name })}>
    <figcaption>${icon('sketch')} Wireframe
    <button class="note" data-comment="wireframe" aria-label="Comment on wireframe" title="Comment on wireframe">${icon('note')}</button></figcaption>
    <div class="canvas">${sketchPart(part, p, file)}</div></figure>`
}

const sectionFor = (p) => p.section || (p.useCase ? 'useCases' : p.principle ? 'principles' : undefined)
const paragraphs = (text) =>
  (text || '')
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean)
    .map((s) => `<p>${esc(s)}</p>`)
    .join('')
const sectionLinks = (m, p) =>
  entries(sections)
    .filter(([id]) => entries(m[id]).length)
    .map(([id, title]) =>
      button(
        'section',
        id,
        icon(id === 'principles' ? 'reference' : 'people') + esc(title),
        'chapter',
        sectionFor(p) === id,
      ),
    )
    .join('')

// Disclosure is local to this reader. The shared reading position only changes on selection.
function outline(m, p, expanded) {
  const active = p.trail.join('/')
  const byParent = new Map()
  for (const [key, f] of entries(m.features)) {
    for (const parent of f.parents?.length ? f.parents : ['']) {
      if (!byParent.has(parent)) byParent.set(parent, [])
      byParent.get(parent).push([key, f])
    }
  }
  function branch(parent, prefix) {
    const rows = (byParent.get(parent) || []).map(([key, f]) => {
      const path = prefix + key
      const children = byParent.has(key)
      const open = children && expanded.has(path)
      const disclosure = children
        ? `<button class="twist" data-toggle="${path}" aria-expanded="${open}" aria-label="${open ? 'Collapse' : 'Expand'} ${esc(f.title)}">${icon(open ? 'down' : 'arrow')}</button>`
        : `<span class="leaf" aria-hidden="true"></span>`
      return `<li><div class="tree-row${active === path ? ' selected' : ''}">${disclosure}${button('branch', path, esc(f.title), 'topic', active === path)}</div>${open ? branch(key, path + '/') : ''}</li>`
    })
    return rows.length ? `<ul>${rows.join('')}</ul>` : ''
  }
  const roots = branch('', '')
  const refs = sectionLinks(m, p)
  return (
    button('ancestor', '0', icon('home') + 'Overview', 'chapter', !active && !sectionFor(p)) +
    (roots ? muted('Feature tree') + roots : '') +
    (refs ? `<div class="references">${refs}</div>` : '')
  )
}
function readingList(m, title, items, kind, p, file) {
  if (!items.length) return ''
  return (
    `<section class="reading-list">${title ? `<h2>${esc(title)}</h2>` : ''}` +
    items
      .map(([key, item]) => {
        const name = item.title || item.role
        const target = move(m, p, kind, key)
        const info = annotation(target, name, file, { kind })
        return `<article${info}><h3>${button(kind, key, esc(name), 'passage')}</h3>${paragraphs(item.description || item.goal)}</article>`
      })
      .join('') +
    '</section>'
  )
}
function overview(m, p, file) {
  const refs = sectionLinks(m, p)
  return (
    (m.purpose && m.description ? `<aside>${muted('Purpose')}${paragraphs(m.purpose)}</aside>` : '') +
    (refs ? `<nav class="quick" aria-label="Reference">${refs}</nav>` : '') +
    readingList(m, 'Main features', children(m), 'feature', p, file)
  )
}
function featureText(m, p, f, file) {
  const related = (f.related || []).map((k) => button('related', k, esc(m.features[k].title), 'passage'))
  const designs = entries(f.designs).map(
    ([, d]) =>
      `<a class="passage" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">${esc(d.title)}</a>`,
  )
  const parts = children(m, p.trail.at(-1))
  return (
    readingList(m, 'Subfeatures', parts, 'feature', p, file) +
    readingList(m, 'Requirements', entries(f.requirements), 'requirement', p, file) +
    (related.length
      ? `<section class="resources"><h2>Related features</h2>${related.join('')}</section>`
      : '') +
    (designs.length
      ? `<section class="resources"><h2>Design references</h2>${designs.join('')}</section>`
      : '')
  )
}

function actions(f, p) {
  const items = available(f, p.state)
  const walk = (parent) =>
    nested(
      items
        .filter(([, a]) => a.parent === parent)
        .map(([k, a]) => link('action', k, a.title, 'actions', p.action === k) + walk(k)),
    )
  return walk(undefined) || empty('No actions are described for this selection.')
}
function stateButton(f, p, k, style = 'state') {
  return button('state', k, esc(f.states[k].title), style, p.state === k)
}
function states(f, p) {
  const nodes = entries(f.states)
  if (!nodes.length) return empty('No product states have been described here.')
  const edges = transitions(f).filter((e) => !p.state || e.from === p.state)
  // A destination can also have outgoing transitions. Link to it instead of drawing a second node.
  const sources = new Set(edges.map((e) => e.from))
  const drawn = new Set(sources)
  const target = (edge) => {
    if (edge.loop) return `<span class="return">${icon('loop')}Same state</span>`
    const style = drawn.has(edge.to) ? 'destination' : 'state'
    drawn.add(edge.to)
    return icon('arrow') + stateButton(f, p, edge.to, style)
  }
  const groups = nodes
    .filter(([k]) => sources.has(k))
    .map(([key]) => {
      const out = edges.filter((e) => e.from === key)
      return `<section class="source">${stateButton(f, p, key)}${nested(
        out.map(
          (edge) =>
            `<div class="edge">${button('edge', edge.key, esc(edge.label) + (edge.condition ? `<small>${esc(edge.condition)}</small>` : ''), 'event', p.case === edge.key)}
        ${target(edge)}</div>`,
        ),
      )}</section>`
    })
  const other = nodes.filter(([k]) => !drawn.has(k)).map(([key]) => stateButton(f, p, key))
  return groups.join('') + (other.length ? `<div class="other">${other.join('')}</div>` : '')
}
function paths(f, p) {
  const groups = decisions(f, p.state, p.action)
  return (
    groups
      .map(
        (g) =>
          `<div class="decision"><strong>${icon('decisions')}${esc(g.title)}</strong>` +
          nested(
            g.paths.map(([key, c]) =>
              button(
                'case',
                key,
                `${c.when ? `<b>${esc(c.when)}</b>` : ''}<span>${esc(c.then)}</span>`,
                'result',
                p.case === key,
              ),
            ),
          ) +
          '</div>',
      )
      .join('') || empty('No outcomes are described for this selection.')
  )
}

function panel(m, p, f, file) {
  const allowed = viewsFor(m, p)
  const titles = { features: 'Details', states: 'States', actions: 'Actions', decisions: 'Decisions' }
  const labels = { states: 'State graph', actions: 'Action tree', decisions: 'Decision tree' }
  const content = featureText(m, p, f, file)
  if (allowed.length === 1) return content
  const tabs = allowed.map((v) =>
    button('view', v, icon(v === 'features' ? 'requirement' : v) + titles[v], 'tab', v === p.view),
  )
  const nav = `<nav aria-label="Views" class="tabs">${tabs.join('')}</nav>`
  if (p.view === 'features') return `<section class="detail-view">${nav}${content}</section>`
  const body = p.view === 'states' ? states(f, p) : p.view === 'actions' ? actions(f, p) : paths(f, p)
  const clear =
    p.view === 'decisions' && p.action
      ? button('all', '', icon('up') + 'All actions', 'small')
      : p.view === 'states' && p.state
        ? button('unselect', '', icon('up') + 'All states', 'small')
        : ''
  return `<section class="browser">${nav}<div class="graph" aria-label="${labels[p.view]}"><div class="graphbar">${muted(labels[p.view])}${clear}</div>${body}</div></section>`
}

function route(m, p, f) {
  const parts = [button('ancestor', '0', icon('home') + 'Overview', 'crumb')]
  p.trail.forEach((k, i) =>
    parts.push(button('ancestor', String(i + 1), esc(m.features[k].title), 'crumb')),
  )
  if (sectionFor(p)) parts.push(button('section', sectionFor(p), esc(sections[sectionFor(p)]), 'crumb'))
  if (p.state) parts.push(button('state', p.state, esc(f.states[p.state].title), 'crumb'))
  return `<nav class="crumbs" aria-label="Reading position">${parts.join('<span class="slash">/</span>')}</nav>`
}
function description(m, p, f, file) {
  const d = describe(m, p)
  const c = d.outcome
  const via = f?.actions?.[p.action]?.via
  const path = c?.state
    ? `<div class="transition">${esc(c.state.subject)} · ${esc(f.states[c.state.from].title)} → ${esc(f.states[c.state.to].title)}</div>`
    : ''
  const outcomeLinks =
    p.action && !c && p.view !== 'decisions'
      ? decisions(f, p.state, p.action)
          .flatMap((g) => g.paths)
          .map(([k, item]) =>
            button(
              'case',
              k,
              `${icon('arrow')}<span>${item.when ? `<b>${esc(item.when)}</b> ` : ''}${esc(item.then)}</span>`,
              'outcome',
            ),
          )
          .join('')
      : ''
  return `<section id="description"${annotation(p, d.title, file, { kind: d.kind })}>
    <h1>${esc(d.title)}</h1>${c?.when ? `<p class="condition">${esc(c.when)}</p>` : ''}
    ${paragraphs(d.description)}${path}
    ${via?.length ? `<p>${esc(via.join(' · '))}</p>` : ''}${outcomeLinks}</section>`
}

function render(product, p, mode) {
  const { model: m, presentation, file = 'requirements/' + p.project + '.yaml' } = product
  const f = m.features?.[p.trail.at(-1)]
  const intro = route(m, p, f) + description(m, p, f, file)
  if (p.section)
    return (
      intro +
      readingList(m, '', entries(m[p.section]), p.section === 'principles' ? 'principle' : 'useCase', p, file)
    )
  if (p.principle || p.useCase || p.requirement) return intro
  if (!f) return intro + overview(m, p, file)
  const visual = mode.name ? sketch(p, mode.name, presentation.sketches[mode.name], file) : ''
  const hint = mode.hint ? `<p class="hint">${icon('sketch')}${esc(mode.hint)}</p>` : ''
  const details = panel(m, p, f, file)
  if (!visual && !details) return intro + hint
  return (
    intro +
    hint +
    `<div class="workspace ${visual && details ? 'paired' : ''}">${visual}${details}</div>`
  )
}
