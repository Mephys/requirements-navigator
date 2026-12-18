import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const name = 'requirements-navigator'

function npm(...args) {
  return execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim()
}

function setup() {
  const skill = path.join(os.homedir(), '.agents', 'skills', name)
  const target = path.join(skill, 'SKILL.md')
  const source = fs.readFileSync(path.join(root, 'skills', name, 'SKILL.md'), 'utf8')
  const existing = fs.lstatSync(skill, { throwIfNoEntry: false })
  if (existing && (!existing.isDirectory() || fs.readdirSync(skill).some((item) => item !== 'SKILL.md'))) {
    throw Error('A different skill already exists at ' + skill)
  }
  const installed = fs.lstatSync(target, { throwIfNoEntry: false })
  if (installed && (!installed.isFile() || fs.readFileSync(target, 'utf8').replaceAll('\r\n', '\n') !== source.replaceAll('\r\n', '\n'))) {
    throw Error('Review the existing skill before replacing it at ' + target)
  }

  const linked = path.join(npm('root', '-g'), name)
  const current = fs.lstatSync(linked, { throwIfNoEntry: false })
  if (current && fs.realpathSync(linked) !== fs.realpathSync(root)) {
    throw Error('A different installation already exists at ' + linked)
  }

  if (!fs.existsSync(path.join(root, 'node_modules', 'yaml', 'package.json'))) {
    npm('ci', '--ignore-scripts', '--no-audit', '--no-fund')
  }
  npm('link', '--ignore-scripts', '--no-audit', '--no-fund')
  if (fs.realpathSync(linked) !== fs.realpathSync(root)) throw Error('Could not link the local CLI.')
  fs.mkdirSync(skill, { recursive: true })
  if (!installed) fs.writeFileSync(target, source, { flag: 'wx' })
  console.log('Installed the requirements-navigator command and personal skill at ' + target)
}

try {
  setup()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
