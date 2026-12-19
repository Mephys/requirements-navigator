import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { readModel, validate } from '../src/model/yaml.js'
import {
  available,
  decisions,
  describe,
  move,
  pathTo,
  resolvePosition,
  viewsFor,
  sketchFor,
  transitions,
  validatePosition,
  views,
} from '../src/model/navigation.js'
import { render, outline } from '../src/web/render.js'
import { store } from '../src/application/store.js'
import { server } from '../src/server.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const db = store(root)
// A small test product keeps navigation tests independent of the installed projects.
const sample = {
  key: 'library',
  model: validate({
    title: 'Library',
    purpose: 'Browse books.',
    features: {
      books: { title: 'Books', description: 'Browse the collection.' },
      settings: { title: 'Settings', description: 'Choose a language.' },
      selection: {
        parents: ['books'],
        title: 'Choose a book',
        description: 'Read the selected book.',
        states: { empty: { title: 'No book selected' }, selected: { title: 'Book selected' } },
        actions: {
          select: { title: 'Open a book', states: ['empty'] },
          change: { title: 'Switch books', states: ['selected'] },
        },
        cases: {
          open: {
            action: 'select',
            then: 'Display the book.',
            state: { subject: 'Selection', from: 'empty', to: 'selected' },
          },
          change: {
            action: 'change',
            then: 'Display the next book.',
            state: { subject: 'Selection', from: 'selected', to: 'selected' },
          },
        },
      },
    },
  }),
  presentation: {
    bindings: { 'selection/empty': 'shelf', 'selection/selected': 'reading' },
    sketches: {
      shelf: { type: 'panel', name: 'Bookshelf', target: 'selection' },
      reading: { type: 'panel', name: 'Book pages', target: 'selection' },
    },
  },
}
const navigator = db.get('navigator')
const start = { project: sample.key, trail: ['books', 'selection'], view: 'states' }
const choose = (p, k, v) => move(sample.model, p, k, v)
const focus = (state) => choose(start, 'state', state)
const drawing = (p) => sketchFor(p, sample.presentation)
test('a purpose and one sentence suffice', () => {
  const model = readModel(
    'title: Inbox\npurpose: Read mail.\nfeatures:\n  settings:\n    title: Settings\n    description: Choose the language.',
  )
  for (const view of views) {
    const p = { project: 'mail', trail: ['settings'], view }
    const html = render({ model, presentation: {} }, p, {})
    assert.match(html, /Choose the language/)
    assert.doesNotMatch(html, /<figure|No sketch/)
  }
})
test('invalid links, duplicate identifiers and cycles are rejected', () => {
  const tiny = { title: 'App', description: 'Browse.' }
  for (const props of [
    { parents: ['a'] },
    { parents: ['missing'] },
    { related: ['missing'] },
    {
      cases: {
        x: { event: 'Open', then: 'Open it.', state: { subject: 'Window', from: 'x', to: 'y' } },
      },
    },
    { actions: { x: { title: 'Choose', parent: 'x' } } },
  ]) {
    assert.throws(() => validate({ ...tiny, features: { a: { ...tiny, ...props } } }))
  }
  assert.throws(() => readModel('title: X\ntitle: Y\npurpose: Work.'))
})
test('a case can have an external trigger without claiming a state change', () => {
  const f = {
    title: 'Sync',
    description: 'Receive mail.',
    cases: { mail: { event: 'Mail arrives', then: 'Update the counter.' } },
  }
  validate({ title: 'Mail', purpose: 'Mail', features: { sync: f } })
  assert.equal(decisions(f)[0].title, 'Mail arrives')
  assert.deepEqual(transitions(f), [])
})
test('switches preserve state, action and wireframe', () => {
  const p = choose(focus('selected'), 'action', 'change')
  for (const view of views) {
    const changed = choose(p, 'view', view)
    assert.deepEqual(changed, { ...p, view })
    assert.equal(drawing(changed).name, 'reading')
    validatePosition(sample.model, changed)
  }
  const outcome = choose(p, 'case', 'change')
  assert.equal(outcome.state, 'selected')
  assert.equal(drawing(outcome).name, 'reading')
  assert.equal(transitions(sample.model.features.selection).find((t) => t.key === 'change').loop, true)
})
test('inspecting the transition is different from selecting its destination', () => {
  assert.equal(start.state, undefined)
  const before = focus('empty')
  for (const kind of ['edge', 'case']) {
    const inspected = choose(before, kind, 'open')
    assert.equal(drawing(inspected).name, 'shelf')
    assert.equal(inspected.state, 'empty')
    assert.equal(describe(sample.model, inspected).outcome.state.to, 'selected')
  }
  assert.equal(drawing(focus('selected')).name, 'reading')
  assert.deepEqual(describe(sample.model, before).actions, ['select'])
  assert.throws(() => validatePosition(sample.model, { ...before, action: 'change' }))
})
test('a missing sketch never inherits an unrelated example', () => {
  const presentation = structuredClone(sample.presentation)
  delete presentation.bindings['selection/empty']
  const empty = focus('empty')
  const result = sketchFor(empty, presentation)
  assert.deepEqual(result, {})
  assert.doesNotMatch(render(sample, empty, result), /<figure|Book pages/)
  const settings = choose(choose(empty, 'ancestor', '0'), 'feature', 'settings')
  assert.equal(settings.state, undefined)
  assert.equal(drawing(settings).hint, undefined)
  assert.equal(drawing(settings).name, undefined)
  presentation.bindings['selection/empty'] = 'reading'
  assert.equal(sketchFor(empty, presentation).name, 'reading')
})
test('overview, requirements and graphs contain only valid navigation commands', () => {
  for (const product of [sample, navigator]) {
    const { model, presentation } = product
    for (const key of [undefined, ...Object.keys(model.features)]) {
      const f = model.features[key]
      for (const state of [undefined, ...Object.keys(f?.states || {})]) {
        for (const view of views) {
          const p = {
            project: product.key,
            trail: key ? pathTo(model, key) : [],
            view,
            ...(state ? { state } : {}),
          }
          const html = render(product, p, sketchFor(p, presentation))
          for (const [, command, value] of html.matchAll(/data-go="([^"]+)" data-key="([^"]*)"/g)) {
            const next = move(model, p, command, value)
            validatePosition(model, next)
            assert.ok(describe(model, next).title)
          }
          const sketch = html.match(/<div class="canvas">([\s\S]*?)<\/figure>/)?.[1]
          if (sketch) {
            assert.doesNotMatch(sketch, /<button|<a |data-go=|onclick/)
            assert.match(sketch, /oai-annotation-metadata/)
          }
        }
      }
    }
  }
})
test('nested actions and decisions remain navigable', () => {
  const { model } = navigator
  const p = { project: 'navigator', trail: pathTo(model, 'actions'), view: 'actions' }
  assert.match(
    render(navigator, p, {}),
    /Inspect an action[\s\S]+<ul class="tree">[\s\S]+Examine a possible outcome/,
  )
  assert.equal(decisions(model.features.sketches, undefined, 'inspect')[0].paths.length, 4)
  assert.equal(
    available(model.features.views, 'feature').some(([k]) => k === 'inspect-action'),
    false,
  )
})
function workspace(t) {
  const local = fs.mkdtempSync(path.join(tmpdir(), 'requirements-navigator-'))
  t.after(() => fs.rmSync(local, { recursive: true, force: true }))
  return local
}
test('revision checks preserve comments and isolate the reading position', (t) => {
  const dir = workspace(t),
    a = store(dir),
    b = store(dir)
  const first = a.create('mail', 'Mail', 'Read mail.')
  const source = '# Keep this comment\ntitle: Mail\npurpose: Read your mail.\n'
  const updated = b.update('mail', first.revision, source)
  assert.throws(() => a.update('mail', first.revision, source), /changed/)
  assert.throws(() => a.update('mail', updated.revision, 'bad: 1'))
  assert.throws(() => a.get('../secret'))
  const p = { project: 'mail', trail: [], view: 'features' }
  assert.deepEqual(a.focus(p), b.current())
  assert.equal(fs.readFileSync(path.join(a.data, 'mail.yaml'), 'utf8'), source)
})
test('local HTTP service restricts browser writes to valid same-origin reading positions', async (t) => {
  const dir = workspace(t)
  store(dir).create('mail', 'Mail', 'Inspect messages.')
  const app = server(dir)
  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise((resolve) => app.close(resolve)))
  const url = 'http://127.0.0.1:' + app.address().port
  const post = (origin, trail) =>
    fetch(url + '/api/focus', {
      method: 'POST',
      headers: { origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ project: 'mail', trail, view: 'features' }),
    })
  assert.equal((await post('http://invalid.local', [])).status, 403)
  assert.equal((await post(url, ['unknown'])).status, 400)
  assert.equal((await post(url, [])).status, 200)
  assert.equal(store(dir).current().project, 'mail')
  assert.equal((await fetch(url + '/requirements/mail.yaml')).status, 404)
})

const overview = { project: 'navigator', trail: [], view: 'features' }
test('the tree separates disclosure from selection and includes features only', () => {
  const { model } = navigator
  const p = { ...overview, trail: ['features'], requirement: 'overview' }
  const closed = outline(model, p, new Set())
  const opened = outline(model, p, new Set(['features']))
  assert.match(closed, /aria-label="Expand Explore the product"/)
  assert.doesNotMatch(closed, /Browse the feature tree/)
  assert.match(opened, /aria-label="Collapse Explore the product"/)
  assert.match(opened, /data-go="branch" data-key="features\/tree"/)
  assert.doesNotMatch(opened, /data-toggle="features\/tree"|What the root feature explains|Expand a branch/)
  assert.equal(describe(model, p).title, 'What the root feature explains')
  assert.deepEqual(move(model, p, 'branch', 'features/tree'), {
    ...overview,
    trail: ['features', 'tree'],
  })
  assert.deepEqual(describe(model, overview).children, ['projects', 'features', 'behavior', 'agents', 'persistence'])
})
test('references read as complete chapters without unrelated controls', () => {
  for (const key of ['useCases', 'principles']) {
    const p = move(navigator.model, { ...overview, trail: ['features'] }, 'section', key)
    const page = render(navigator, p, sketchFor(p, navigator.presentation))
    for (const entry of Object.values(navigator.model[key]))
      assert.ok(page.includes(entry.role || entry.title))
    assert.doesNotMatch(page, /<figure|class="tabs"|class="graph"/)
  }
  const detail = { ...overview, trail: ['features', 'reading'], requirement: 'selection' }
  const focused = render(navigator, detail, sketchFor(detail, navigator.presentation))
  assert.match(focused, /data-group="requirements" open/)
  assert.match(focused, /data-group="behavior"/)
  assert.match(focused, /id="sketch-compact"/)
  assert.equal(
    sketchFor({ ...overview, principle: 'clarity' }, { bindings: { '/': 'mail' } }).name,
    undefined,
  )
})
test('the product is the tree root and its own introduction contains both passive sketches', () => {
  const { model, presentation } = navigator
  const html = render(navigator, overview, sketchFor(overview, presentation))
  assert.equal(describe(model, overview).kind, 'Feature')
  assert.equal(model.features.overview, undefined)
  assert.match(html, /<h1>Requirements Navigator<\/h1>[\s\S]+?<\/p><\/section><div class="illustrations">/)
  assert.match(html, /id="sketch-codex"[\s\S]+class="connector"[\s\S]+id="sketch-main-view"[\s\S]+Motivation[\s\S]+Product vision[\s\S]+Main use cases/)
  assert.doesNotMatch(html, /Main features|class="tabs"|>Overview</)
  const pictures = [...html.matchAll(/<div class="canvas">([\s\S]*?)<\/figure>/g)]
  assert.equal(pictures.length, 2)
  for (const [, canvas] of pictures) {
    assert.match(canvas, /oai-annotation-metadata/)
    assert.doesNotMatch(canvas, /<button|<a |data-go=|onclick/)
  }
  assert.match(pictures[0][1], /Codex chat/)
  assert.doesNotMatch(pictures[1][1], /Codex chat/)
  assert.match(pictures[1][1], /Feature tree[\s\S]*Feature preview/)
  for (const { goal } of Object.values(model.useCases)) {
    for (const paragraph of goal.split('\n\n')) assert.ok(html.includes(paragraph))
  }
  assert.match(html, /<summary>Principles/)
  const tree = outline(model, overview, new Set())
  assert.match(tree, /Requirements Navigator/)
  assert.doesNotMatch(tree, />Overview<|data-go="section"/)
})
test('readers can find the structure of a specification and the dedicated Sketches feature', () => {
  const { model } = navigator
  const principles = render(navigator, move(model, overview, 'section', 'principles'), {})
  for (const key of ['introduction', 'use-cases', 'principles', 'structure', 'cases', 'transitions', 'illustrations']) {
    assert.ok(principles.includes(model.principles[key].title))
  }
  assert.ok(!model.features.wireframes)
  const sketches = move(model, overview, 'branch', 'features/sketches')
  const description = render(navigator, sketches, sketchFor(sketches, navigator.presentation))
  assert.match(description, /The project menu in context/)
  assert.match(description, /Read the sketch in context/)
  assert.match(description, /Which selection determines the sketch/)
  assert.doesNotMatch(description, /Bookshelf|Inbox/)
  assert.deepEqual(pathTo(model, 'designs'), ['features', 'sketches', 'designs'])
})
test('behavior links a decision, action and state edge in the same feature', () => {
  const shop = db.get('shop')
  const base = { project: 'shop', view: 'features', trail: ['cancellation'] }
  const p = move(shop.model, base, 'case', 'shipped')
  const html = render(shop, p, sketchFor(p, shop.presentation))
  assert.match(html, /data-group="behavior" open/)
  for (const [kind, key] of [['edge', 'shipped'], ['action', 'cancel'], ['case', 'shipped']])
    assert.ok(html.includes(`data-go="${kind}" data-key="${key}" aria-current="true"`))
  assert.match(html, /Same state/)
  assert.match(html, /data-go="ancestor" data-key="0"/)
  assert.doesNotMatch(html, /class="tabs"/)
  assert.equal(move(shop.model, p, 'edge', 'paid').case, 'paid')
  assert.equal(move(shop.model, p, 'ancestor', '0').trail.length, 0)
})
test('feature sketches follow the selected reading state and share the same requirements', () => {
  const { model, presentation } = navigator
  const reading = move(model, overview, 'branch', 'features/reading')
  const tree = move(model, overview, 'branch', 'features/tree')
  assert.equal(sketchFor(tree, presentation).name, 'tree')
  assert.deepEqual(viewsFor(model, reading), views)
  for (const state of ['compact', 'detail']) {
    const position = move(model, reading, 'state', state)
    const sketch = sketchFor(position, presentation)
    assert.equal(sketch.name, state)
    const page = render(navigator, position, sketch)
    const canvas = page.split('<div class="canvas">')[1].split('</figure>')[0]
    for (const { title, description } of Object.values(model.features.repositories.requirements)) {
      assert.equal(canvas.includes(title), state === 'detail')
      assert.equal(canvas.includes(description), state === 'detail')
    }
    const edge = transitions(model.features.reading).find((item) => item.from === state)
    assert.equal(edge.to, state === 'compact' ? 'detail' : 'compact')
  }
})
test('only relevant views are available, including after a state or action is selected', () => {
  const m = sample.model
  assert.deepEqual(viewsFor(m, { ...start, trail: ['settings'] }), ['features'])
  assert.deepEqual(viewsFor(m, start), views)
  assert.deepEqual(viewsFor(navigator.model, { ...overview, trail: ['features', 'tree'] }), [
    'features',
    'actions',
    'decisions',
  ])
  const model = structuredClone(m)
  delete model.features.selection.cases.change
  assert.deepEqual(viewsFor(model, focus('selected')), ['features', 'states', 'actions'])
  assert.equal(resolvePosition(model, { ...focus('selected'), view: 'decisions' }).view, 'features')
})
test('older links recover the current parent path, explicit paths to shared features survive', () => {
  const old = { ...overview, trail: ['reading'], requirement: 'selection' }
  const resolved = resolvePosition(navigator.model, old)
  assert.deepEqual(resolved.trail, ['features', 'reading'])
  assert.equal(resolved.requirement, 'selection')
  const model = structuredClone(navigator.model)
  model.features.reading.parents.push('behavior')
  const alternate = move(model, overview, 'branch', 'behavior/reading')
  assert.deepEqual(resolvePosition(model, alternate).trail, ['behavior', 'reading'])
  assert.throws(() => resolvePosition(model, { ...old, requirement: 'unrelated' }))
})

test('the bundled shop has its own requirements, sketches and annotation paths', () => {
  const shop = db.get('shop')
  assert.equal(shop.file, 'examples/online-shop/requirements/shop.yaml')
  assert.equal(navigator.file, 'requirements/navigator.yaml')
  assert.equal(db.list().filter((entry) => entry.key === 'shop').length, 1)
  const p = { project: 'shop', view: 'features', trail: ['cancellation'], state: 'shipped' }
  const html = render(shop, p, sketchFor(p, shop.presentation))
  assert.match(html, /<figure/)
  const tags = [...html.matchAll(/oai-annotation-metadata="([^"]+)"/g)]
  assert.ok(tags.length >= 3)
  for (const [, metadata] of tags) assert.ok(metadata.includes(shop.file))
})

test('example edits stay with their project and conflicting identifiers are rejected', (t) => {
  const dir = workspace(t)
  const folder = path.join(dir, 'examples', 'demo', 'requirements')
  fs.mkdirSync(folder, { recursive: true })
  const file = path.join(folder, 'demo.yaml')
  fs.writeFileSync(file, 'title: Demo\npurpose: Read.\n')
  const workspaceStore = store(dir)
  const demo = workspaceStore.get('demo')
  assert.throws(() => workspaceStore.create('demo', 'Demo', 'Duplicate.'), /in use/)
  const text = 'title: Demo\npurpose: Review.\n'
  workspaceStore.update('demo', demo.revision, text)
  assert.equal(fs.readFileSync(file, 'utf8'), text)
  const duplicate = path.join(dir, 'requirements', 'demo.yaml')
  assert.equal(fs.existsSync(duplicate), false)
  fs.writeFileSync(duplicate, text)
  assert.throws(() => workspaceStore.get('demo'), /Duplicate project/)
  assert.match(workspaceStore.list()[0].error, /Duplicate project/)
})
