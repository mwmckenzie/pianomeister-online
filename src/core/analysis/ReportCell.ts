import type { TimeThrough } from '../listenBack/TimeThrough'
import type { ReportedTime } from './ReportedTime'

/** One time through as the page lists it, and where to find it: it can be listened back to. */
export type ReportCell = ReportedTime & TimeThrough
