// Shared by the browser and the CLI. A product state is never inferred from a missing selection.
export const views = ['features', 'states', 'actions', 'decisions']
export const sections = { useCases: 'Use cases', principles: 'Product principles' }

export function readingText(p) {
  return !p.trail.length || Boolean(p.requirement)
}

export function viewsFor(m, p) {
  const result = ['features']
  if (readingText(p)) return result
  const feature = m.features[p.trail.at(-1)]
  if (entries(feature.states).length) result.push('states')
  if (available(feature, p.state).length) result.push('actions')
  if (decisions(feature, p.state, p.action).length) result.push('decisions')
  return result
}

// Keep links to an existing feature usable after it moves under a new parent.
export function resolvePosition(m, position) {
  let p = position
  try {
    validatePosition(m, p)
  } catch (error) {
    const leaf = p.trail?.at(-1)
    if (!leaf || !Object.hasOwn(m.features || {}, leaf)) throw error
    p = { ...p, trail: pathTo(m, leaf) }
    validatePosition(m, p)
  }
  if (!viewsFor(m, p).includes(p.view)) p = { ...p, view: 'features' }
  return p
}
export { move, sketchFor }
function sketchFor(p, presentation) {
  if (readingText(p)) return {}
  const feature = p.trail.at(-1)
  const address = p.state ? feature + '/' + p.state : feature
  const name = Object.hasOwn(presentation.bindings, address) ? presentation.bindings[address] : undefined
  const hasSketches = Object.keys(presentation.bindings).some(
    (k) => k === feature || k.startsWith(feature + '/'),
  )
  if (p.state && !name && hasSketches) return { hint: 'No sketch for this state.' }
  return { name }
}
function move(m, p, kind, key) {
  const { project, view, trail, state } = p
  const base = { project, view, trail }
  const scoped = state ? { ...base, state } : base
  const f = m.features?.[trail.at(-1)]
  switch (kind) {
    case 'view':
      return { ...p, view: key }
    case 'ancestor':
      return { ...base, trail: trail.slice(0, Number(key)), view: 'features' }
    case 'branch':
      return { project, view: 'features', trail: key.split('/') }
    case 'feature':
      return { ...base, view: 'features', trail: [...trail, key] }
    case 'related':
      return { ...base, view: 'features', trail: pathTo(m, key) }
    case 'state':
      return { ...base, state: key }
    case 'unselect':
      return base
    case 'all':
      return scoped
    case 'case':
    case 'edge': {
      const action = f.cases[key].action
      return { ...scoped, ...(action ? { action } : {}), case: key }
    }
    case 'action':
      return { ...scoped, action: key }
    case 'requirement':
      return { ...scoped, view: 'features', requirement: key }
    case 'section':
    case 'principle':
    case 'useCase':
      return { project, view: 'features', trail: [], [kind]: key }
    default:
      throw Error('Unknown navigation command.')
  }
}
export const entries = (items) => Object.entries(items || {})
export const children = (m, parent) =>
  entries(m.features).filter(([, f]) => (parent ? f.parents?.includes(parent) : !f.parents?.length))
export function pathTo(m, id) {
  const f = m.features?.[id]
  if (!f) throw Error('Unknown feature: ' + id)
  return [...(f.parents?.length ? pathTo(m, f.parents[0]) : []), id]
}
export function available(f, state) {
  function visible(a) {
    return (
      (!state || !a.states || a.states.includes(state)) && (!a.parent || visible(f.actions[a.parent]))
    )
  }
  return entries(f.actions).filter(([, a]) => visible(a))
}
export function trigger(f, c) {
  return c.event || f.actions[c.action].title
}
export function decisions(f, state, action) {
  const allowed = new Set(available(f, state).map(([k]) => k))
  const groups = new Map()
  for (const [key, c] of entries(f.cases)) {
    if (action && action !== c.action) continue
    if (c.action && !allowed.has(c.action)) continue
    if (state && c.state && c.state.from !== state) continue
    const id = c.action ? 'action:' + c.action : 'event:' + c.event
    if (!groups.has(id)) groups.set(id, { title: trigger(f, c), action: c.action, paths: [] })
    groups.get(id).paths.push([key, c])
  }
  return [...groups.values()]
}
export function transitions(f) {
  return entries(f.cases)
    .filter(([, c]) => c.state)
    .map(([key, c]) => ({
      key,
      label: trigger(f, c),
      condition: c.when,
      ...c.state,
      loop: c.state.from === c.state.to,
    }))
}
export function validatePosition(m, p) {
  const require = (ok, kind) => {
    if (!ok) throw Error('Invalid selection: ' + kind)
  }
  require(p && Array.isArray(p.trail) && views.includes(p.view), 'path or view')
  const permitted = [
    'project',
    'view',
    'trail',
    'state',
    'action',
    'case',
    'requirement',
    'section',
    'principle',
    'useCase',
    'stamp',
  ]
  for (const key of Object.keys(p)) {
    require(permitted.includes(key) &&
      (key === 'trail' || (typeof p[key] === 'string' && p[key].length)), key)
  }
  let parent
  for (const key of p.trail) {
    require(children(m, parent).some(([k]) => k === key), 'feature path')
    parent = key
  }
  const f = m.features?.[parent]
  const has = (items, key) => Object.hasOwn(items || {}, key)
  if (p.state) require(has(f?.states, p.state), 'state')
  if (p.action) require(f && available(f, p.state).some(([k]) => k === p.action), 'action')
  if (p.case) {
    require(has(f?.cases, p.case), 'case')
    const c = f.cases[p.case]
    require(!p.action || c.action === p.action, 'case action')
    require(!p.state || !c.state || c.state.from === p.state, 'case source')
    require(!c.action || available(f, p.state).some(([k]) => k === c.action), 'case availability')
  }
  if (p.requirement) require(has(f?.requirements, p.requirement), 'requirement')
  if (p.section) require(!parent && has(sections, p.section) && entries(m[p.section]).length, 'section')
  if (p.principle) require(!parent && has(m.principles, p.principle), 'principle')
  if (p.useCase) require(!parent && has(m.useCases, p.useCase), 'use case')
  require([p.case, p.requirement, p.principle, p.useCase, p.section].filter(Boolean).length <=
    1, 'multiple details')
  return p
}
export function describe(m, p) {
  validatePosition(m, p)
  const id = p.trail.at(-1),
    f = m.features?.[id],
    c = f?.cases?.[p.case]
  let item = f || m,
    kind = f ? 'Feature' : 'Product',
    key = id
  if (p.state) {
    item = f.states[p.state]
    kind = 'State'
    key = p.state
  }
  if (p.action) {
    item = f.actions[p.action]
    kind = 'Action'
    key = p.action
  }
  if (p.requirement) {
    item = f.requirements[p.requirement]
    kind = 'Requirement'
    key = p.requirement
  }
  if (c) {
    item = { title: trigger(f, c), description: c.then }
    kind = 'Outcome'
    key = p.case
  }
  if (p.principle) {
    item = m.principles[p.principle]
    kind = 'Principle'
    key = p.principle
  }
  if (p.useCase) {
    const use = m.useCases[p.useCase]
    item = { title: use.role, description: use.goal }
    kind = 'Use case'
    key = p.useCase
  }
  if (p.section) {
    item = { title: sections[p.section] }
    kind = 'Section'
    key = p.section
  }
  return {
    kind,
    key,
    title: item.title,
    description: item.description || item.purpose,
    path: [m.title, ...p.trail.map((k) => m.features[k].title)],
    outcome: c,
    actions: f ? available(f, p.state).map(([k]) => k) : [],
    children: p.section || p.useCase || p.principle ? [] : children(m, id).map(([k]) => k),
    ...(p.section ? { entries: m[p.section] } : {}),
    ...(f?.requirements ? { requirements: Object.keys(f.requirements) } : {}),
  }
}
