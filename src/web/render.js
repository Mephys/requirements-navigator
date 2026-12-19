import {
  entries,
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
  expand: 'M4 20L19 5M8 5h11v11',
  restore: 'M20 4L5 19M16 19H5V8',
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
function illustrations(product, p, mode, file) {
  const names = mode.names || (mode.name ? [mode.name] : [])
  if (!names.length) return ''
  const pictures = names.map((name) => {
    const part = product.presentation.sketches[name]
    const id = 'sketch-' + name
    const label = part.name || 'Sketch'
    return `<figure id="${id}"${annotation(p, label, file, { sketch: name })}>
      <figcaption>${icon('sketch')} ${esc(label)}
      <button class="note" data-comment="${id}" aria-label="Comment on sketch">${icon('note')}</button></figcaption>
      <div class="canvas">${sketchPart(part, p, file)}</div></figure>`
  })
  return '<div class="illustrations">' + pictures.join('<div class="connector" aria-hidden="true"></div>') + '</div>'
}

const sectionFor = (p) => p.section || (p.useCase ? 'useCases' : p.principle ? 'principles' : undefined)
const paragraphs = (text) =>
  (text || '')
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean)
    .map((s) => `<p>${esc(s)}</p>`)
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
  return '<h2>' + icon('features') + ' Feature tree</h2>' +
    button('ancestor', '0', esc(m.title), 'chapter', !active) + roots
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
        return `<article${info}><h3>${button(kind, key, esc(name), 'passage', kind === 'requirement' && key === p.requirement)}</h3>${paragraphs(item.description || item.goal)}</article>`
      })
      .join('') +
    '</section>'
  )
}
function references(m, p, file) {
  const cases = entries(m.useCases).map(([key, item]) => {
    const [heading, ...body] = item.goal.split(/\n\s*\n/)
    const title = body.length ? heading : item.role
    const target = move(m, p, 'useCase', key)
    return `<article${annotation(target, title, file, { kind: 'useCase' })}>
      <h3>${button('useCase', key, esc(title), 'passage')}</h3>${paragraphs(body.length ? body.join('\n\n') : heading)}</article>`
  })
  return (cases.length ? '<section class="reading-list"><h2>Main use cases</h2>' + cases.join('') + '</section>' : '') +
    (entries(m.principles).length ? '<details data-group="principles"><summary>Principles</summary>' +
      readingList(m, '', entries(m.principles), 'principle', p, file) + '</details>' : '')
}

function requirements(m, p, f, file) {
  const items = entries(f.requirements)
  if (!items.length) return ''
  return `<details data-group="requirements"${p.requirement ? ' open' : ''}>
    <summary>Requirements <small>${items.length}</small></summary>` +
    readingList(m, '', items, 'requirement', p, file) + '</details>'
}

function resources(m, f) {
  const related = (f.related || []).map((k) => button('related', k, esc(m.features[k].title), 'passage'))
  const designs = entries(f.designs).map(
    ([, d]) => `<a class="passage" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">${esc(d.title)}</a>`,
  )
  return (related.length ? '<section class="resources"><h2>Related features</h2>' + related.join('') + '</section>' : '') +
    (designs.length ? '<section class="resources"><h2>Design references</h2>' + designs.join('') + '</section>' : '')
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
  const edges = transitions(f).filter((e) =>
    (!p.state || e.from === p.state) && (!p.action || f.cases[e.key].action === p.action))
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
  const other = (p.action ? [] : nodes).filter(([k]) => !drawn.has(k)).map(([key]) => stateButton(f, p, key))
  if (!groups.length && !other.length) return empty('No transition is recorded for this action.')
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

function behavior(m, p, f, file) {
  const selection = { ...p }
  delete selection.requirement
  const views = viewsFor(m, selection)
  if (views.length === 1) return ''
  const clear = (p.state ? button('unselect', '', icon('up') + 'All states', 'small') : '') +
    (p.action ? button('all', '', icon('up') + 'All actions', 'small') : '')
  const group = (key, title, draw) => views.includes(key)
    ? `<section class="graph" aria-label="${title}"><h3>${icon(key)}${title}</h3>${draw(f, p)}</section>` : ''
  const selected = !p.requirement && (p.action || p.case || p.state)
  const detail = selected ? description(m, p, file, 'h2') : ''
  return `<details data-group="behavior"${p.view !== 'features' || selected ? ' open' : ''}>
    <summary>Behavior</summary>${clear ? '<div class="scope">' + clear + '</div>' : ''}
    ${detail}<div class="graphs">${group('actions', 'Action tree', actions)}
    ${group('decisions', 'Decision tree', paths)}${group('states', 'State graph', states)}</div></details>`
}

function route(m, p) {
  const parts = [button('ancestor', '0', esc(m.title), 'crumb')]
  p.trail.forEach((k, i) =>
    parts.push(button('ancestor', String(i + 1), esc(m.features[k].title), 'crumb')),
  )
  if (sectionFor(p)) parts.push(button('section', sectionFor(p), esc(sections[sectionFor(p)]), 'crumb'))
  return `<div class="path"><nav class="crumbs" aria-label="Reading position">${parts.join(icon('arrow'))}</nav>
    <button id="width" aria-controls="outline" aria-label="Full width">${icon('expand')}<span>Full width</span></button></div>`
}

function description(m, p, file, heading) {
  const d = describe(m, p)
  const c = d.outcome
  const f = m.features?.[p.trail.at(-1)]
  const via = f?.actions?.[p.action]?.via
  const path = c?.state
    ? `<div class="transition">${esc(c.state.subject)} · ${esc(f.states[c.state.from].title)} → ${esc(f.states[c.state.to].title)}</div>`
    : ''
  return `<section ${heading === 'h1' ? 'id="description"' : 'class="selection"'}${annotation(p, d.title, file, { kind: d.kind })}>
    <${heading}>${esc(d.title)}</${heading}>${c?.when ? `<p class="condition">${esc(c.when)}</p>` : ''}
    ${paragraphs(d.description)}${path}
    ${via?.length ? `<p>${esc(via.join(' · '))}</p>` : ''}</section>`
}

function render(product, p, mode) {
  const { model: m, file = 'requirements/' + p.project + '.yaml' } = product
  const f = m.features?.[p.trail.at(-1)]
  const path = route(m, p)
  if (p.section || p.principle || p.useCase) {
    return path + description(m, p, file, 'h1') +
      (p.section ? readingList(m, '', entries(m[p.section]), p.section === 'principles' ? 'principle' : 'useCase', p, file) : '')
  }

  const item = f || m
  const [first, ...rest] = (item.description || item.purpose).split(/\n\s*\n/)
  const text = rest.map((part) => part === 'Motivation' || part === 'Product vision'
    ? '<h2>' + esc(part) + '</h2>' : paragraphs(part)).join('')
  const feature = { project: p.project, trail: p.trail, view: 'features' }
  const intro = `<section id="description"${annotation(feature, item.title, file, { kind: 'Feature' })}>
    <h1>${esc(item.title)}</h1>${paragraphs(first)}</section>`
  const visual = illustrations(product, p, mode, file)
  if (!f) return path + intro + visual + '<div class="prose">' + text + '</div>' + references(m, p, file)
  return path + intro + paragraphs(rest.join('\n\n')) + visual + requirements(m, p, f, file) +
    behavior(m, p, f, file) + resources(m, f)
}
