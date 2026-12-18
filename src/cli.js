#!/usr/bin/env node
import fs from 'node:fs'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { stringify } from 'yaml'
import { store } from './application/store.js'
import { pathTo, describe, resolvePosition } from './model/navigation.js'
import { check } from './model/yaml.js'
const root = fileURLToPath(new URL('../', import.meta.url)),
  db = store(root)
const [cmd = 'help', key, ...args] = process.argv.slice(2)
const print = (v) => console.log(stringify(v, { lineWidth: 0 }).trimEnd())
const port = 43131,
  url = 'http://127.0.0.1:' + port + '/'
async function live() {
  try {
    const response = await fetch(url + 'api/ping', { signal: AbortSignal.timeout(800) })
    const data = await response.json()
    return data.app === 'requirements-navigator' && data.root === root
  } catch {
    return false
  }
}
async function start() {
  if (!(await live())) {
    const child = spawn(
      process.execPath,
      [fileURLToPath(new URL('server.js', import.meta.url)), String(port)],
      {
        cwd: root,
        windowsHide: true,
        detached: true,
        stdio: 'ignore',
      },
    )
    child.unref()
    for (let i = 0; i < 35; i++) {
      await new Promise((resolve) => setTimeout(resolve, 120))
      if (await live()) break
    }
    check(
      await live(),
      'Service unavailable. Check port 43131 or run node src/server.js in the foreground.',
    )
  }
  console.log(url)
}
function select(project, ...tokens) {
  const { model } = db.get(project)
  const p = { project, trail: [], view: 'features' }
  for (const token of tokens) {
    const [kind, value] = token.split(':')
    if (!value) throw Error('Expected kind:id')
    if (kind === 'feature') p.trail = pathTo(model, value)
    else if (kind === 'path') p.trail = value.split('/')
    else if (
      ['view', 'state', 'action', 'case', 'requirement', 'useCase', 'principle', 'section'].includes(
        kind,
      )
    )
      p[kind] = value
    else throw Error('Unknown focus target: ' + kind)
  }
  return db.focus(resolvePosition(model, p))
}
try {
  switch (cmd) {
    case 'start':
      await start()
      break
    case 'open':
      if (key) select(key, ...args)
      await start()
      break
    case 'help':
    case '--help':
    case '-h':
      console.log(fs.readFileSync(new URL('agent-guide.md', import.meta.url), 'utf8').trimEnd())
      break
    case 'repositories':
      print(db.repositories())
      break
    case 'add':
    case 'remove':
      check(args.length === 0, 'Quote paths that contain spaces.')
      print({ [cmd]: db[cmd](key) })
      break
    case 'list':
      print(db.list())
      break
    case 'create':
      db.create(key, args[0], args.slice(1).join(' '), process.cwd())
      select(key)
      print({ created: key })
      break
    case 'focus':
      print(select(key, ...args))
      break
    case 'context': {
      const ctx = db.current()
      check(ctx, 'No selection yet. Open a project first.')
      const { model, revision, file } = db.get(ctx.project)
      print({ revision, file, position: ctx, ...describe(model, ctx) })
      break
    }
    case 'show':
      {
        const { revision, model, file } = db.get(key)
        print({ revision, file, model })
      }
      break
    case 'validate': {
      const list = key ? [db.get(key)] : db.list()
      for (const p of list) {
        console.log(p.key, p.error || 'OK')
        if (p.error) process.exitCode = 1
      }
      break
    }
    case 'apply': {
      const [rev, filename] = args
      const source = filename ? fs.readFileSync(filename, 'utf8') : fs.readFileSync(0, 'utf8')
      print({ revision: db.update(key, rev, source).revision })
      break
    }
    default:
      throw Error('Unknown command. Run requirements-navigator help.')
  }
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
