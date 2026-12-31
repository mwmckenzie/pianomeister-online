import type { SongReport } from '@/core/analysis/SongReport'
import type { TakeAnalysis } from '@/core/analysis/TakeAnalysis'

import type { AnalysisRequest } from './AnalysisRequest'
import type { ReportRequest } from './ReportRequest'
import type { WorkerJob } from './WorkerJob'
import type { WorkerReply } from './WorkerReply'

interface Waiting {
  readonly job: WorkerJob
  readonly resolve: (result: unknown) => void
  readonly reject: (error: Error) => void
}

/**
 * The analysis worker, started on first use: it analyses takes and works out the analysis page's
 * figures. Where none runs, the work is done here.
 */
export class AnalysisWorkerClient {
  private worker: Worker | null = null
  private failed = false
  private nextId = 1
  private readonly waiting = new Map<number, Waiting>()

  analyse(request: AnalysisRequest): Promise<readonly TakeAnalysis[]> {
    return this.run({ kind: 'analyse', request }) as Promise<readonly TakeAnalysis[]>
  }

  report(request: ReportRequest): Promise<SongReport> {
    return this.run({ kind: 'report', request }) as Promise<SongReport>
  }

  private run(job: WorkerJob): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const waiting: Waiting = { job, resolve, reject }
      const worker = this.start()
      if (worker === null) {
        void this.runHere(waiting)
        return
      }
      const id = this.nextId++
      this.waiting.set(id, waiting)
      worker.postMessage({ id, ...job })
    })
  }

  private start(): Worker | null {
    if (this.worker !== null || this.failed) return this.worker
    try {
      const worker = new Worker(new URL('./analysisWorker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (event: MessageEvent<WorkerReply>) => this.settle(event.data)
      // The worker itself couldn't load or run: do its work here instead.
      worker.onerror = () => this.giveUp()
      this.worker = worker
    } catch {
      this.failed = true
    }
    return this.worker
  }

  private settle(reply: WorkerReply): void {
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

  private async runHere({ job, resolve, reject }: Waiting): Promise<void> {
    try {
      const { answerWorkerJob } = await import('./answerWorkerJob')
      resolve(answerWorkerJob(job))
    } catch (e) {
      reject(e instanceof Error ? e : new Error(String(e)))
    }
  }
}
