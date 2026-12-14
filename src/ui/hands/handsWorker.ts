// Detection and splitting off the main thread: a long song's split takes about a second.
import { answerHandsRequest } from './answerHandsRequest'
import type { HandsReply, HandsRequest } from './HandsWorkerMessage'

/** A result's size in bytes: a file's length, else its JSON's (milestone 15's probe). */
function sizeOf(result: unknown): number {
  return result instanceof Uint8Array ? result.byteLength : (JSON.stringify(result)?.length ?? 0)
}

onmessage = (
  event: MessageEvent<HandsRequest & { readonly id: number; readonly measure?: boolean }>,
) => {
  const { id, measure, ...request } = event.data
  const start = performance.now()
  let reply: HandsReply
  try {
    reply = { id, result: answerHandsRequest(request) }
  } catch (e) {
    reply = { id, error: e instanceof Error ? e.message : String(e) }
  }
  const workerMs = Number((performance.now() - start).toFixed(1))
  // Measured here, off the main thread, and only when the probe is on.
  const bytes = measure === true && 'result' in reply ? sizeOf(reply.result) : undefined
  postMessage({ ...reply, workerMs, ...(bytes === undefined ? {} : { bytes }) })
}
