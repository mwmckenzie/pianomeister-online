import type { TakeAnalysis } from '@/core/analysis/TakeAnalysis'

import type { AnalysisReply, AnalysisRequest } from './AnalysisRequest'

interface Waiting {
  readonly request: AnalysisRequest
  readonly resolve: (result: readonly TakeAnalysis[]) => void
  readonly reject: (error: Error) => void
}

/** Analyses takes in a worker of its own, started on first use; where none runs, here. */
export class AnalysisWorkerClient {
  private worker: Worker | null = null
  private failed = false
  private nextId = 1
  private readonly waiting = new Map<number, Waiting>()

  analyse(request: AnalysisRequest): Promise<readonly TakeAnalysis[]> {
    return new Promise((resolve, reject) => {
      const job: Waiting = { request, resolve, reject }
      const worker = this.start()
      if (worker === null) {
        void this.runHere(job)
        return
      }
      const id = this.nextId++
      this.waiting.set(id, job)
      worker.postMessage({ id, ...request })
    })
  }

  private start(): Worker | null {
    if (this.worker !== null || this.failed) return this.worker
    try {
      const worker = new Worker(new URL('./analysisWorker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (event: MessageEvent<AnalysisReply>) => this.settle(event.data)
      // The worker itself couldn't load or run: do its work here instead.
      worker.onerror = () => this.giveUp()
      this.worker = worker
    } catch {
      this.failed = true
    }
    return this.worker
  }

  private settle(reply: AnalysisReply): void {
    const job = this.waiting.get(reply.id)
    this.waiting.delete(reply.id)
    if ('error' in reply) job?.reject(new Error(reply.error))
    else job?.resolve(reply.result)
  }

  private giveUp(): void {
    this.failed = true
    this.worker?.terminate()
    this.worker = null
    const jobs = [...this.waiting.values()]
    this.waiting.clear()
    for (const job of jobs) void this.runHere(job)
  }

  private async runHere({ request, resolve, reject }: Waiting): Promise<void> {
    try {
      const { answerAnalysisRequest } = await import('./answerAnalysisRequest')
      resolve(answerAnalysisRequest(request))
    } catch (e) {
      reject(e instanceof Error ? e : new Error(String(e)))
    }
  }
}
