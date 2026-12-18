import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { store } from '../src/application/store.js'

function workspace(t) {
  const temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'navigator workspace ')))
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }))
  const root = path.join(temp, 'navigator')
  const project = path.join(temp, 'product repository')
  fs.mkdirSync(project)
  return { root, project, db: store(root) }
}

test('registration survives restarts and one folder can contain two independent products', (t) => {
  const { root, project, db } = workspace(t)
  assert.throws(() => db.create('mobile', 'Mobile', 'Read.', project), /add/)
  db.add(project)
  db.add(project + path.sep)
  assert.deepEqual(fs.readdirSync(project), [])
  db.create('desktop', 'Desktop', 'Write.', project)
  db.create('mobile', 'Mobile', 'Read.', project)
  const reopened = store(root)
  assert.deepEqual(reopened.repositories(), [{ path: project, available: true }])
  assert.deepEqual(reopened.list().map((entry) => entry.key), ['desktop', 'mobile'])
  const mobile = reopened.get('mobile')
  assert.equal(mobile.file, path.join(project, 'requirements', 'mobile.yaml'))
  const update = 'title: Mobile\npurpose: Read offline.\n'
  reopened.update('mobile', mobile.revision, update)
  assert.throws(() => db.update('mobile', mobile.revision, update), /changed/)
  assert.equal(db.get('desktop').model.purpose, 'Write.')
  db.remove(project)
  assert.deepEqual(reopened.list(), [])
  assert.equal(fs.readFileSync(mobile.file, 'utf8'), update)
  assert.deepEqual(fs.readdirSync(db.data), [])
})

test('a missing folder is remembered and can be unregistered without affecting other projects', (t) => {
  const { project, db } = workspace(t)
  db.create('bundled', 'Bundled', 'Review.')
  db.add(project)
  db.create('sample', 'Sample', 'Review.', project)
  const moved = project + '-moved'
  fs.renameSync(project, moved)
  assert.deepEqual(db.repositories(), [{ path: project, available: false }])
  assert.deepEqual(db.list().map((entry) => entry.key), ['bundled'])
  db.remove(project)
  db.add(moved)
  assert.equal(db.get('sample').model.title, 'Sample')
})

test('only existing local directories are accepted', (t) => {
  const { project, db } = workspace(t)
  const file = path.join(project, 'notes.txt')
  fs.writeFileSync(file, 'notes')
  for (const value of [undefined, '', 'https://example.com/repo', 'git@example.com:org/repo',
    'file:///tmp/project', '//server/share', file, path.join(project, 'missing')]) {
    assert.throws(() => db.add(value))
  }
  assert.deepEqual(db.repositories(), [])
})

test('external projects load local sketches and conflicting identifiers never redirect an edit', (t) => {
  const { project, db } = workspace(t)
  db.add(project)
  db.create('book', 'Book', 'Read.', project)
  const dir = path.join(project, 'presentation', 'book')
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'sketches.yaml'), 'bindings: { /: book }\nsketches: { book: { type: panel } }\n')
  const original = db.get('book')
  assert.equal(original.presentation.bindings['/'], 'book')
  const text = fs.readFileSync(original.file, 'utf8')
  fs.writeFileSync(path.join(db.data, 'book.yaml'), text)
  assert.throws(() => db.update('book', original.revision, 'title: New\npurpose: Write.'), /Duplicate/)
  assert.equal(fs.readFileSync(original.file, 'utf8'), text)
})
