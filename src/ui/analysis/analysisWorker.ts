// Takes are matched and measured off the main thread (milestone 18).
import type { AnalysisReply, AnalysisRequest } from './AnalysisRequest'
import { answerAnalysisRequest } from './answerAnalysisRequest'

onmessage = (event: MessageEvent<AnalysisRequest & { readonly id: number }>) => {
  const { id, ...request } = event.data
  let reply: AnalysisReply
  try {
    reply = { id, result: answerAnalysisRequest(request) }
  } catch (e) {
    reply = { id, error: e instanceof Error ? e.message : String(e) }
  }
  postMessage(reply)
}
