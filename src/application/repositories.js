import fs from 'node:fs'
import path from 'node:path'
import { parse, stringify } from 'yaml'
import { check } from '../model/yaml.js'

function localPath(input) {
  check(typeof input === 'string' && input.trim(), 'Provide a local repository directory.')
  const drive = process.platform === 'win32' && /^[a-z]:[\\/]/i.test(input)
  check(!/^[\\/]{2}/.test(input) && (drive || !/^[a-z][\w+.-]*:|^[^\\/]*@[^\\/]*:/i.test(input)),
    'Use a local directory, not a remote URL or network share.')
  return path.resolve(input)
}

function directory(input) {
  try {
    const dir = fs.realpathSync(input)
    if (fs.statSync(dir).isDirectory()) return localPath(dir)
  } catch (error) {
    if (!['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM'].includes(error.code)) throw error
  }
}

export function repositories(root, local, write) {
  const registry = path.join(local, 'repositories.yaml')
  const home = fs.realpathSync(root)

  function bundled() {
    const examples = path.join(home, 'examples')
    if (!fs.existsSync(examples)) return [home]
    const folders = fs.readdirSync(examples, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => path.join(examples, entry.name))
    return [home, ...folders]
  }

  function registered() {
    if (!fs.existsSync(registry)) return []
    const paths = parse(fs.readFileSync(registry, 'utf8'))?.repositories
    check(Array.isArray(paths) && paths.every((dir) => typeof dir === 'string' && path.isAbsolute(dir)),
      'Invalid local repository list at ' + registry)
    return paths.map(localPath)
  }

  function list() {
    return registered().map((dir) => ({ path: dir, available: directory(dir) === dir }))
  }

  function roots() {
    return [...new Set([...bundled(), ...list().filter((r) => r.available).map((r) => r.path)])]
  }

  function add(input) {
    const dir = directory(localPath(input))
    check(dir, 'The local repository directory is unavailable.')
    const paths = registered()
    if (!bundled().includes(dir) && !paths.includes(dir)) {
      write(registry, stringify({ repositories: [...paths, dir] }))
    }
    return dir
  }

  function remove(input) {
    const resolved = localPath(input)
    const paths = registered()
    const dir = paths.includes(resolved) ? resolved : directory(resolved)
    check(paths.includes(dir), 'This directory is not registered.')
    write(registry, stringify({ repositories: paths.filter((item) => item !== dir) }))
    return dir
  }

  function destination(input) {
    const dir = directory(localPath(input))
    check(roots().includes(dir), 'Run requirements-navigator add . from the target repository first.')
    return dir
  }

  return { add, remove, list, roots, destination }
}
