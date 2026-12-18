import { move, resolvePosition, describe, sketchFor } from '../model/navigation.js'
import { render, icon, outline } from './render.js'

const $ = (id) => document.getElementById(id)
const main = $('main'),
  select = $('products')
let product,
  position,
  generation = 0,
  polling = false,
  pending = Promise.resolve()
function notice(message = '') {
  $('notice').textContent = message
  $('notice').hidden = !message
}
async function request(path, data) {
  const res = await fetch(
    '/api/' + path,
    data
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
      : {},
  )
  const result = await res.json()
  if (!res.ok) throw Error(result.error || res.statusText)
  return result
}
function url(p) {
  const { stamp, trail, ...keys } = p
  return '#' + new URLSearchParams({ ...keys, trail: trail.join('/') })
}
function fromUrl() {
  if (!location.hash) return null
  const p = Object.fromEntries(new URLSearchParams(location.hash.slice(1)))
  return { ...p, view: p.view || 'features', trail: p.trail ? p.trail.split('/') : [] }
}
const tree = $('outline')
const browse = $('browse')
const expandedByProduct = new Map()
function expanded() {
  if (!expandedByProduct.has(position.project)) expandedByProduct.set(position.project, new Set())
  return expandedByProduct.get(position.project)
}
function redrawTree(reveal = false) {
  const paths = expanded()
  if (reveal) {
    for (let i = 1; i < position.trail.length; i++) paths.add(position.trail.slice(0, i).join('/'))
  }
  const scroll = tree.scrollTop
  tree.innerHTML = outline(product.model, position, paths)
  tree.scrollTop = scroll
}
function showTree(open) {
  browse.setAttribute('aria-expanded', String(open))
  browse.innerHTML = icon('features') + 'Feature tree' + icon(open ? 'collapse' : 'down')
}
showTree(false)
browse.onclick = () => showTree(browse.getAttribute('aria-expanded') !== 'true')
function display(p, historyMode, top = true) {
  const reveal = position?.project !== p.project || position.trail.join('/') !== p.trail.join('/')
  position = p
  const { model, presentation } = product
  const selection = describe(model, p)
  document.title = selection.title + ' · Navigator'
  select.value = p.project
  const markup = render(product, p, sketchFor(p, presentation))
  main.innerHTML = markup
  redrawTree(reveal)
  if (historyMode) history[historyMode + 'State'](null, '', url(p))
  if (top) window.scrollTo(0, 0)
}
function navigate(p, historyMode = 'push', top = true) {
  p = resolvePosition(product.model, p)
  const ticket = ++generation
  notice()
  display(p, historyMode, top)
  pending = pending
    .then(() => request('focus', p))
    .then((saved) => {
      if (ticket === generation) position = saved
    })
    .catch((e) => {
      if (ticket === generation) notice(e.message)
    })
}
async function sync(initial = false) {
  if (polling && !initial) return
  const ticket = ++generation
  polling = true
  try {
    await pending
    const { list, context } = await request('status')
    if (ticket !== generation) return
    const valid = list.filter((x) => !x.error)
    if (!valid.length) throw Error(list[0]?.error || 'No products available.')
    const listKey = JSON.stringify(valid.map((x) => [x.key, x.title]))
    if (select.dataset.list !== listKey) {
      select.replaceChildren(...valid.map((x) => new Option(x.title, x.key)))
      select.dataset.list = listKey
      select.parentElement.hidden = list.length < 2
      if (product) select.value = product.key
    }
    const route = initial ? fromUrl() : null
    const next = route || context || { project: valid[0].key, trail: [], view: 'features' }
    const info = list.find((x) => x.key === next.project)
    if (info?.error) throw Error(info.error)
    if (!info) {
      product = await request('model?key=' + encodeURIComponent(valid[0].key))
      navigate({ project: product.key, trail: [], view: 'features' }, 'replace')
      notice('That project is unavailable. Showing ' + product.model.title + '.')
      return
    }
    const dirty =
      product?.key !== info.key ||
      product.file !== info.file ||
      product.revision !== info.revision ||
      product.presentation.version !== info.sketches
    if (!initial && !dirty && position?.stamp === next.stamp) return
    const incoming = dirty ? await request('model?key=' + encodeURIComponent(info.key)) : product
    if (ticket !== generation) return
    product = incoming
    try {
      const resolved = resolvePosition(product.model, next)
      if (resolved !== next) {
        navigate(resolved, 'replace')
        return
      }
    } catch {
      navigate({ project: info.key, trail: [], view: 'features' }, 'replace')
      notice('That selection is unavailable. Showing the product overview.')
      return
    }
    if (route || !context) navigate(next, 'replace')
    else {
      notice()
      display(next, 'replace', initial || position?.stamp !== next.stamp)
    }
  } finally {
    polling = false
  }
}
function comment(el) {
  const metadata = JSON.parse(el.getAttribute('oai-annotation-metadata'))
  const api = document.oai?.annotation
  notice()
  try {
    if (api?.request(el, { metadata, mode: 'default' })?.accepted) {
      el.classList.add('requested')
      setTimeout(() => el.classList.remove('requested'), 1600)
      return
    }
  } catch {
    /* Annotations may be unavailable in the current browser. */
  }
  notice('Use Annotate in the Codex toolbar or share the page link in chat.')
}
$('comment').innerHTML = icon('note') + 'Comment'
$('comment').onclick = () => {
  if ($('description')) comment($('description'))
}
document.querySelector('.layout').addEventListener('click', (event) => {
  const btn = event.target.closest('button')
  if (!btn) return
  if (btn.dataset.toggle) {
    const path = btn.dataset.toggle
    const open = expanded()
    if (open.has(path)) open.delete(path)
    else open.add(path)
    redrawTree()
    tree.querySelector('[data-toggle="' + CSS.escape(path) + '"]')?.focus({ preventScroll: true })
    return
  }
  if (btn.dataset.comment) return comment($(btn.dataset.comment))
  const { go, key } = btn.dataset
  if (!go) return
  showTree(false)
  const next = move(product.model, position, go, key)
  navigate(next, 'push', go !== 'view')
  if (go === 'view') main.querySelector('.tab[aria-current]')?.focus({ preventScroll: true })
})
select.onchange = async () => {
  const ticket = ++generation
  try {
    const incoming = await request('model?key=' + encodeURIComponent(select.value))
    if (ticket !== generation) return
    product = incoming
    navigate({ project: product.key, trail: [], view: 'features' })
  } catch (e) {
    notice(e.message)
  }
}
const refresh = () => sync(true).catch((e) => notice(e.message))
window.addEventListener('popstate', refresh)
refresh()
setInterval(() => {
  if (!document.hidden) sync().catch((e) => notice(e.message))
}, 1800)
