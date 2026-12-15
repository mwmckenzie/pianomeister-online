import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { extname, join, normalize } from 'node:path'

/**
 * A static server for the offline tests (milestone 16): one production build at a time under
 * `/pianomeister-online/`, switchable mid-test (a deploy), with a log of what was asked for and
 * faults to inject. Samples are served as a short silent WAV, as the functional tests do
 * (e2e/fixtures.ts), with the requested file's type: nothing is ever heard.
 */
export class OfflineServer {
  /** The build served now. */
  root: string
  /** Paths served from another build than `root` (a CDN still serving a file of the last deploy). */
  readonly stale = new Map<string, string>()
  /** Paths that fail: an HTTP error, or the body cut off after half its length. */
  readonly faults = new Map<string, 500 | 'cut'>()
  /** Every path asked for, in order. */
  readonly log: string[] = []
  private server: Server | null = null

  constructor(
    root: string,
    private readonly silent: Buffer,
    readonly port = 4190,
    readonly base = '/pianomeister-online/',
  ) {
    this.root = root
  }

  get url(): string {
    return `http://localhost:${this.port}${this.base}`
  }

  async start(): Promise<void> {
    this.server = createServer((request, response) => {
      const path = decodeURIComponent(new URL(request.url ?? '/', 'http://x').pathname)
      this.log.push(path)
      if (!path.startsWith(this.base)) {
        response.writeHead(404).end()
        return
      }
      const fault = this.faults.get(path)
      if (fault === 500) {
        response.writeHead(500).end()
        return
      }
      const rel = path.slice(this.base.length) || 'index.html'
      if (rel.startsWith('samples/')) {
        const headers = {
          'content-type': TYPES[extname(rel)] ?? 'audio/ogg',
          'cache-control': 'no-cache',
        }
        response.writeHead(200, { ...headers, 'content-length': this.silent.length })
        if (fault === 'cut') {
          response.write(this.silent.subarray(0, this.silent.length >> 1))
          response.destroy()
        } else response.end(this.silent)
        return
      }
      const root = this.stale.get(path) ?? this.root
      const file = normalize(join(root, rel))
      if (!file.startsWith(normalize(root)) || !existsSync(file) || statSync(file).isDirectory()) {
        response.writeHead(404).end()
        return
      }
      const headers = {
        'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
        'cache-control': 'no-cache',
      }
      response.writeHead(200, { ...headers, 'content-length': statSync(file).size })
      createReadStream(file).pipe(response)
    })
    await new Promise<void>((resolve) => this.server?.listen(this.port, resolve))
  }

  /** Paths asked for since `from` (an index into the log). */
  since(from: number): string[] {
    return this.log.slice(from)
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve) => this.server?.close(() => resolve()))
  }
}

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.mid': 'audio/midi',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
}
