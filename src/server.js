import http from 'node:http'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { check } from './model/yaml.js'
import { store } from './application/store.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const assets = new Map([
  ['/', 'index.html'],
  ['/style.css', 'style.css'],
  ['/app.js', 'app.js'],
  ['/model/navigation.js', '../model/navigation.js'],
  ['/render.js', 'render.js'],
  ['/sketch.css', 'sketch.css'],
])
const host = '127.0.0.1'
export function server(dir = root) {
  const db = store(dir)
  return http.createServer(async (req, res) => {
    const address = host + ':' + req.socket.localPort
    const send = (code, v, type = 'application/json') => {
      res.writeHead(code, {
        'Content-Type': type + '; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          "default-src 'self'; base-uri 'none'; form-action 'self'; object-src 'none'; frame-ancestors 'none'",
      })
      res.end(type === 'application/json' ? JSON.stringify(v) : v)
    }
    try {
      check(req.headers.host === address, 'Invalid host', 403)
      const u = new URL(req.url, 'http://' + address),
        p = u.pathname
      if (req.method === 'GET' && assets.has(p)) {
        const name = assets.get(p),
          type = name.endsWith('.html')
            ? 'text/html'
            : name.endsWith('.css')
              ? 'text/css'
              : 'text/javascript'
        return send(200, fs.readFileSync(new URL('web/' + name, import.meta.url)), type)
      }
      if (req.method === 'GET' && p === '/api/ping')
        return send(200, { app: 'requirements-navigator', root: dir })
      if (req.method === 'GET' && p === '/api/status')
        return send(200, { list: db.list(), context: db.current() })
      if (req.method === 'GET' && p === '/api/model') return send(200, db.get(u.searchParams.get('key')))
      check(req.method === 'POST' && p === '/api/focus', 'Unknown route', 404)
      check(
        req.headers.origin === 'http://' + address && req.headers['content-type'] === 'application/json',
        'Cross-origin changes are disabled.',
        403,
      )
      let raw = ''
      req.setEncoding('utf8')
      for await (const part of req) {
        raw += part
        check(raw.length < 16384, 'Request too large.', 413)
      }
      const a = JSON.parse(raw)
      return send(200, db.focus(a))
    } catch (e) {
      send(e.status || 400, { error: e.message })
    }
  })
}
if (process.argv[1] === fileURLToPath(import.meta.url))
  server().listen(Number(process.argv[2] || 43131), host)
