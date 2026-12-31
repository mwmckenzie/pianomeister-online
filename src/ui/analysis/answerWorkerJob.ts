import { answerAnalysisRequest } from './answerAnalysisRequest'
import { answerReportRequest } from './answerReportRequest'
import type { WorkerJob } from './WorkerJob'

/** One job of the analysis worker's. */
export function answerWorkerJob(job: WorkerJob): unknown {
  return job.kind === 'analyse'
    ? answerAnalysisRequest(job.request)
    : answerReportRequest(job.request)
}
