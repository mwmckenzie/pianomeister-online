// The sample-loading measuring page (milestone 14): serves it with the app's own samples and
// smplr, and saves each run's result in test-results/sample-measure/. Silent: see measure.js.
//   node scripts/sample-measure/server.mjs [port]      (default 4180)
// then open http://localhost:<port>/ on the PC, or on a device (CLAUDE.md, Commands).
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { candidates } from './candidates.mjs'

const repo = fileURLToPath(new URL('../../', import.meta.url))
const here = fileURLToPath(new URL('./', import.meta.url))
const results = path.join(repo, 'test-results', 'sample-measure')
const port = Number(process.argv[2] ?? 4180)
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
}
const list = JSON.stringify(candidates())

http
  .createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x')
    if (req.method === 'POST' && url.pathname === '/result') {
      let body = ''
      req.on('data', (c) => (body += c))
      req.on('end', () => {
        const label = (url.searchParams.get('label') ?? 'run').replace(/[^\w-]/g, '_')
        // A run sends its results after every phase, under one id: the file is overwritten,
        // so a run the tablet cuts short still leaves everything up to its last phase.
        const id = (url.searchParams.get('id') ?? new Date().toISOString()).replace(/[^\w-]/g, '-')
        const name = `${label}-${id}.json`
        fs.mkdirSync(results, { recursive: true })
        fs.writeFileSync(path.join(results, name), body)
        console.log(`saved test-results/sample-measure/${name}`)
        res.end('ok')
      })
      return
    }
    res.setHeader('Cache-Control', 'no-store')
    if (url.pathname === '/candidates.json') {
      res.setHeader('Content-Type', 'application/json')
      res.end(list)
      return
    }
    const file =
      url.pathname === '/'
        ? path.join(here, 'index.html')
        : url.pathname === '/smplr.mjs'
          ? path.join(repo, 'node_modules', 'smplr', 'dist', 'index.mjs')
          : url.pathname.startsWith('/samples/')
            ? path.join(
                repo,
                'public',
                'samples',
                'splendid-grand-piano',
                path.basename(url.pathname),
              )
            : path.join(here, path.basename(url.pathname))
    fs.readFile(file, (err, data) => {
      if (err) {
        res.statusCode = 404
        res.end()
        return
      }
      res.setHeader('Content-Type', TYPES[path.extname(file)] ?? 'application/octet-stream')
      res.end(data)
    })
  })
  .listen(port, () => console.log(`Sample measuring page: http://localhost:${port}/`))
