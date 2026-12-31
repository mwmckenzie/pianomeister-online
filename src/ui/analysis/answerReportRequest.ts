import type { AnalysisSong } from '@/core/analysis/AnalysisSong'
import { buildAnalysisSong } from '@/core/analysis/buildAnalysisSong'
import { reportSong } from '@/core/analysis/reportSong'
import type { SongReport } from '@/core/analysis/SongReport'

import type { ReportRequest } from './ReportRequest'

/** The song last prepared: the page asks again for each passage it opens. */
let last: { readonly key: string; readonly song: AnalysisSong } | null = null

/** What the worker does for the analysis page, or the page itself where no worker runs. */
export function answerReportRequest(request: ReportRequest): SongReport {
  const { song, hands, override } = request
  const key = `${song.id}|${song.notes.length}|${hands}|${JSON.stringify(override)}`
  if (last?.key !== key) last = { key, song: buildAnalysisSong(song, hands, override) }
  return reportSong({ ...request, song: last.song })
}
