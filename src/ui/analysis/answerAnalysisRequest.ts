import { analyseTake } from '@/core/analysis/analyseTake'
import { buildAnalysisSong } from '@/core/analysis/buildAnalysisSong'
import type { TakeAnalysis } from '@/core/analysis/TakeAnalysis'

import type { AnalysisRequest } from './AnalysisRequest'

/** What the worker does, or the page itself where no worker runs. */
export function answerAnalysisRequest(request: AnalysisRequest): readonly TakeAnalysis[] {
  const { song, hands, override, takes, options } = request
  const prepared = buildAnalysisSong(song, hands, override)
  return takes.map((take) => analyseTake(take, prepared, options))
}
