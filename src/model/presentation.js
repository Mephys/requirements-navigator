import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { parse } from 'yaml'
import { id, check } from './yaml.js'

const types = [
  'row',
  'column',
  'panel',
  'bar',
  'title',
  'text',
  'muted',
  'active',
  'line',
  'node',
  'arrow',
  'section',
]
function mapping(value, where) {
  check(value && typeof value === 'object' && !Array.isArray(value), 'Expected a mapping at ' + where)
  return value
}
function only(value, allowed, name) {
  for (const key of Object.keys(mapping(value, name)))
    check(allowed.includes(key), 'Unknown field ' + name + '.' + key)
}
function inspectPart(part, model, depth = 0) {
  check(depth < 16, 'Sketch nesting is too deep.')
  only(part, ['type', 'text', 'children', 'target', 'name'], 'sketch')
  check(types.includes(part.type), 'Unknown sketch type: ' + part.type)
  if ('target' in part) {
    const [feature, requirement, ...other] = part.target.split('/')
    const f = model.features?.[id(feature)]
    check(
      f && !other.length && (!requirement || f.requirements?.[id(requirement)]),
      'Unknown annotation target ' + part.target,
    )
  }
  for (const k of ['name', 'text'])
    if (k in part) check(typeof part[k] === 'string', 'Expected text at ' + k)
  if ('children' in part) {
    check(Array.isArray(part.children), 'Expected sketch elements.')
    part.children.forEach((child) => inspectPart(child, model, depth + 1))
  }
}
export function readPresentation(root, product, model) {
  const file = path.join(root, 'presentation', id(product), 'sketches.yaml')
  if (!fs.existsSync(file)) return { bindings: {}, sketches: {}, version: '' }
  check(fs.lstatSync(file).isFile() && fs.realpathSync(file) === path.resolve(file),
    'Expected sketches inside the project directory.')
  const source = fs.readFileSync(file, 'utf8')
  const data = parse(source, { maxAliasCount: 0 })
  only(data, ['bindings', 'sketches'], 'presentation')
  for (const [key, part] of Object.entries(mapping(data.sketches, 'sketches'))) {
    id(key)
    inspectPart(part, model)
  }
  for (const [address, name] of Object.entries(mapping(data.bindings, 'bindings'))) {
    if (address !== '/') {
      const [feature, state, ...rest] = address.split('/')
      const f = model.features?.[id(feature)]
      check(f && !rest.length && (!state || f.states?.[id(state)]), 'Unknown sketch binding ' + address)
    }
    const names = Array.isArray(name) ? name : [name]
    check(names.length && new Set(names).size === names.length, 'Expected distinct sketches at ' + address)
    for (const key of names)
      check(Object.hasOwn(data.sketches, id(key)), 'Unknown sketch ' + key)
  }
  return { ...data, version: createHash('sha256').update(source).digest('hex') }
}
