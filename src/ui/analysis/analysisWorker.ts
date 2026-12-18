// Takes are matched and measured, and the analysis page's figures worked out, off the main
// thread (milestone 18).
import { answerWorkerJob } from './answerWorkerJob'
import type { WorkerJob } from './WorkerJob'
import type { WorkerReply } from './WorkerReply'

onmessage = (event: MessageEvent<WorkerJob & { readonly id: number }>) => {
  const { id, ...job } = event.data
  let reply: WorkerReply
  try {
    reply = { id, result: answerWorkerJob(job as WorkerJob) }
  } catch (e) {
    reply = { id, error: e instanceof Error ? e.message : String(e) }
  }
  postMessage(reply)
}
