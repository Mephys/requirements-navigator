import fs from 'node:fs'
import path from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { parse, stringify } from 'yaml'
import { repositories } from './repositories.js'
import { validatePosition } from '../model/navigation.js'
import { readPresentation } from '../model/presentation.js'
import { blank, check, id, readModel } from '../model/yaml.js'

const hash = (s) => createHash('sha256').update(s).digest('hex')
function write(file, source) {
  const tmp = file + '.' + randomUUID() + '.tmp'
  fs.writeFileSync(tmp, source, { flag: 'wx' })
  try {
    fs.renameSync(tmp, file)
  } finally {
    fs.rmSync(tmp, { force: true })
  }
}
export function store(root) {
  const data = path.join(root, 'requirements'),
    local = path.join(root, '.local')
  for (const dir of [data, local]) fs.mkdirSync(dir, { recursive: true })
  const registry = repositories(root, local, write)
  function requirementsFolder(dir) {
    const folder = path.join(dir, 'requirements')
    const entry = fs.lstatSync(folder, { throwIfNoEntry: false })
    return !entry || entry.isDirectory() ? folder : undefined
  }
  function sourcePath(file) {
    const relative = path.relative(root, file)
    if (path.isAbsolute(relative) || relative.startsWith('..' + path.sep)) return file
    return relative.split(path.sep).join('/')
  }
  function locate(key) {
    const name = id(key) + '.yaml'
    const matches = registry.roots().filter((dir) => {
      const folder = requirementsFolder(dir)
      return folder && fs.existsSync(path.join(folder, name))
    })
    check(matches.length <= 1, 'Duplicate project identifier ' + key, 409)
    const dir = matches[0]
    return dir && { dir, file: path.join(dir, 'requirements', name) }
  }
  const lock = path.join(local, 'write.lock')
  function transaction(fn) {
    let fd
    try {
      fd = fs.openSync(lock, 'wx')
    } catch (e) {
      if (e.code === 'EEXIST') check(false, 'Another agent is saving. Retry the operation.', 409)
      throw e
    }
    try {
      return fn()
    } finally {
      fs.closeSync(fd)
      fs.unlinkSync(lock)
    }
  }
  const cache = new Map()
  function get(key) {
    const location = locate(key)
    check(location, 'Unknown project ' + key, 404)
    const { dir, file: f } = location
    check(fs.lstatSync(f).isFile(), 'Expected a regular YAML file.')
    const source = fs.readFileSync(f, 'utf8'),
      revision = hash(source)
    if (cache.get(key)?.revision !== revision)
      cache.set(key, { key, revision, model: readModel(source) })
    const product = cache.get(key)
    return {
      ...product,
      file: sourcePath(f),
      presentation: readPresentation(dir, key, product.model),
    }
  }
  function list() {
    const names = new Set()
    for (const dir of registry.roots()) {
      try {
        const folder = requirementsFolder(dir)
        if (!folder) continue
        for (const name of fs.readdirSync(folder)) names.add(name)
      } catch (error) {
        if (!['ENOENT', 'EACCES', 'EPERM'].includes(error.code)) throw error
      }
    }
    return [...names]
      .filter((f) => f.endsWith('.yaml'))
      .sort()
      .map((f) => {
        const key = f.slice(0, -5)
        try {
          const { model, revision, presentation, file } = get(key)
          return {
            key,
            file,
            title: model.title,
            revision,
            sketches: presentation.version,
            count: Object.keys(model.features || {}).length,
          }
        } catch (e) {
          return { key, error: e.message }
        }
      })
  }
  function create(key, title, description, directory = root) {
    return transaction(() => {
      const folder = requirementsFolder(registry.destination(directory))
      check(folder, 'Expected a local requirements directory.')
      check(!locate(key), 'This project identifier is in use.', 409)
      const content = blank(title, description)
      fs.mkdirSync(folder, { recursive: true })
      fs.writeFileSync(path.join(folder, key + '.yaml'), content, { flag: 'wx' })
      return get(key)
    })
  }
  function update(key, revision, next) {
    return transaction(() => {
      get(key)
      const { dir, file: f } = locate(key)
      const before = fs.readFileSync(f, 'utf8')
      const msg = 'The requirements have changed. Read the latest version and merge the draft.'
      check(hash(before) === revision, msg, 409)
      check(typeof next === 'string', 'Expected YAML text.')
      readPresentation(dir, key, readModel(next))
      const backups = path.join(local, 'backups', key)
      fs.mkdirSync(backups, { recursive: true })
      fs.writeFileSync(path.join(backups, randomUUID() + '-' + revision.slice(0, 8) + '.yaml'), before)
      check(hash(fs.readFileSync(f)) === revision, msg, 409)
      write(f, next)
      return get(key)
    })
  }
  const contextFile = path.join(local, 'focus.yaml')
  function current() {
    if (!fs.existsSync(contextFile)) return null
    return parse(fs.readFileSync(contextFile, 'utf8'))
  }
  function focus(position) {
    const { model } = get(position.project)
    validatePosition(model, position)
    const value = { ...position, stamp: randomUUID() }
    write(contextFile, stringify(value, { lineWidth: 0 }))
    return value
  }
  return {
    data, local, get, list, create, update, focus, current,
    repositories: registry.list,
    add: (dir) => transaction(() => registry.add(dir)),
    remove: (dir) => transaction(() => registry.remove(dir)),
  }
}
