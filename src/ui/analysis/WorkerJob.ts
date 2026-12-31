import type { AnalysisRequest } from './AnalysisRequest'
import type { ReportRequest } from './ReportRequest'

/** What the analysis worker is asked to do. */
export type WorkerJob =
  | { readonly kind: 'analyse'; readonly request: AnalysisRequest }
  | { readonly kind: 'report'; readonly request: ReportRequest }
