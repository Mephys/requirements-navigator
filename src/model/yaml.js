import { parseDocument, stringify } from 'yaml'

export function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status })
}

const map = (v) => v && typeof v === 'object' && !Array.isArray(v)
export function id(s) {
  check(
    typeof s === 'string' &&
      /^[a-z0-9][a-z0-9-]{0,79}$/.test(s) &&
      !Object.hasOwn(Object.prototype, s) &&
      !/^(con|prn|aux|nul|com\d|lpt\d)$/.test(s),
    'Use lowercase letters, digits and hyphens for identifiers.',
  )
  return s
}
function fields(obj, allowed, where) {
  check(map(obj), where + ' must be a mapping.')
  for (const k of Object.keys(obj))
    check(allowed.includes(k), where + ' has an unknown field named ' + k)
}
function required(obj, names, where) {
  for (const key of names)
    check(typeof obj[key] === 'string' && obj[key].trim(), where + ' needs a non-empty ' + key + '.')
}

function records(items, where, keys, mandatory, inspect = () => {}) {
  if (items === undefined) return
  check(map(items), where + ' must be a mapping.')
  for (const [key, item] of Object.entries(items)) {
    const name = where + '.' + id(key)
    fields(item, keys, name)
    required(item, mandatory, name)
    inspect(item, name, key)
  }
}
function reference(items, key, where) {
  check(Object.hasOwn(items || {}, id(key)), 'Unknown reference ' + key + ' at ' + where)
}
function hierarchy(items, parents, name) {
  const active = new Set(),
    done = new Set()
  function visit(key) {
    if (done.has(key)) return
    check(!active.has(key), 'Cycle in ' + name + ' at ' + key)
    reference(items, key, name)
    active.add(key)
    parents(items[key]).forEach(visit)
    active.delete(key)
    done.add(key)
  }
  Object.keys(items || {}).forEach(visit)
}
function stringList(value, name) {
  check(
    Array.isArray(value) &&
      value.every((v) => typeof v === 'string' && v.trim()) &&
      new Set(value).size === value.length,
    'Expected distinct names in ' + name,
  )
}
const prose = ['title', 'description']
function feature(f, path) {
  if (f.parents !== undefined) stringList(f.parents, path + '.parents')
  records(f.requirements, path + '.requirements', prose, prose)
  records(f.states, path + '.states', prose, ['title'], (state, name) => {
    if ('description' in state) required(state, ['description'], name)
  })
  records(f.actions, path + '.actions', [...prose, 'parent', 'states', 'via'], ['title'], (a, name) => {
    if ('description' in a) required(a, ['description'], name)
    if ('via' in a) stringList(a.via, name)
    if ('parent' in a) reference(f.actions, a.parent, name)
    if ('states' in a) {
      stringList(a.states, name)
      check(a.states.length, 'Expected at least one state in ' + name)
      a.states.forEach((s) => reference(f.states, s, name))
    }
  })
  hierarchy(f.actions, (a) => (a.parent ? [a.parent] : []), path + '.actions')
  records(
    f.cases,
    path + '.cases',
    ['action', 'event', 'when', 'then', 'state'],
    ['then'],
    (c, name) => {
      check('action' in c !== 'event' in c, 'Provide either an action or an event for ' + name)
      if ('action' in c) reference(f.actions, c.action, name)
      if ('event' in c) required(c, ['event'], name)
      if ('when' in c) required(c, ['when'], name)
      if ('state' in c) {
        const keys = ['subject', 'from', 'to']
        fields(c.state, keys, name)
        required(c.state, keys, name)
        for (const end of [c.state.from, c.state.to]) reference(f.states, end, name)
        for (let a = c.action; a; a = f.actions[a].parent) {
          const scope = f.actions[a].states
          check(!scope || scope.includes(c.state.from), 'Action unavailable at source of ' + name)
        }
      }
    },
  )
}
export function validate(m) {
  fields(m, [...prose, 'purpose', 'useCases', 'principles', 'features'], 'Product')
  required(m, ['title'], 'Product')
  check(m.description || m.purpose, 'Provide a description or purpose.')
  for (const key of ['description', 'purpose']) if (key in m) required(m, [key], 'Product')
  records(m.useCases, 'useCases', ['role', 'goal'], ['role', 'goal'])
  records(m.principles, 'principles', prose, prose)
  records(
    m.features,
    'features',
    [...prose, 'requirements', 'parents', 'states', 'actions', 'cases', 'related', 'designs'],
    prose,
    (f, name) => {
      feature(f, name)
      if ('related' in f) {
        stringList(f.related, name)
        f.related.forEach((key) => reference(m.features, key, name))
      }
      records(f.designs, name + '.designs', ['title', 'url'], ['title', 'url'], (link, where) => {
        check(/^https?:\/\//i.test(link.url) && URL.canParse(link.url), 'Invalid design URL at ' + where)
      })
    },
  )
  hierarchy(m.features, (f) => f.parents || [], 'features')
  return m
}
export function readModel(source) {
  const doc = parseDocument(source, { prettyErrors: true })
  const error = doc.errors[0] || doc.warnings[0]
  check(!error, error?.message)
  return validate(doc.toJS({ maxAliasCount: 0 }))
}

export function blank(title, purpose) {
  return stringify(validate({ title, purpose, features: {} }), { lineWidth: 0 })
}
