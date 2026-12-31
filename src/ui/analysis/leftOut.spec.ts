import { expect, it } from 'vitest'

import type { ReportSession } from '@/core/analysis/ReportSession'

import { leftOut } from './leftOut'
import { sessionName } from './sessionName'

const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).getTime()
const session = (day: number, kept: number, hour?: number) =>
  ({ at: at(day, hour), kept }) as ReportSession
const compare = (last: number | null) => ({ last, before: null, best: null })

it('says why a newer session is left out', () => {
  const sessions = [session(19, 4), session(20, 2)]
  expect(leftOut({ sessions, compare: compare(0), phrases: false })).toBe(
    "20 Dec isn't compared: 2 loops measured, and a session needs 3.",
  )
  expect(
    leftOut({ sessions: [...sessions, session(21, 1)], compare: compare(0), phrases: true }),
  ).toBe("The 2 sessions since aren't compared: a session needs 3 measured phrases.")
  expect(leftOut({ sessions, compare: compare(1), phrases: false })).toBeNull()
  expect(leftOut({ sessions, compare: compare(null), phrases: false })).toBe(
    'No session to go by yet: a session needs 3 measured loops.',
  )
})

it('names a session by its day, and by its time where two share one', () => {
  const sessions = [session(19, 3), session(20, 3, 9), session(20, 3, 18)]
  expect(sessionName(at(19), sessions)).toBe('19 Dec')
  expect(sessionName(at(20, 9), sessions)).toContain('09:00')
})
