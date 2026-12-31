import 'fake-indexeddb/auto'

import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { analyseTake } from '@/core/analysis/analyseTake'
import type { Take } from '@/core/play/Take'
import { unpackTakeInput } from '@/core/play/unpackTakeInput'
import type { Song } from '@/core/song/Song'
import { makeTake } from '@/core/testing/makeTake'
import { CANON, playedCanon, steadyRandom } from '@/core/testing/playedCanon'
import { Analyses } from '@/data/Analyses'
import { PianoMeisterDb } from '@/data/PianoMeisterDb'

import type { AnalysisRequest } from './AnalysisRequest'
import { type AnalysisHost, analyseSong } from './analyseSong'

const CONTEXT = { song: { id: 'song' } as Song, hands: 'RRL', override: null }
const OPTIONS = { windowBeats: 0.25, keepFrom: 50 }
const takesOf = (count: number): Take[] =>
  Array.from({ length: count }, (_, i) => makeTake({ id: `t${i}` }))

let db: PianoMeisterDb
let analyses: Analyses
let requests: AnalysisRequest[]
let host: AnalysisHost

beforeEach(() => {
  db = new PianoMeisterDb(`analyse-${Math.random()}`)
  analyses = new Analyses(db)
  requests = []
  host = {
    idle: () => Promise.resolve(),
    analyse: (request) => {
      requests.push(request)
      return Promise.resolve(request.takes.map((t) => ({ takeId: t.id, times: [], loops: [] })))
    },
    stored: (ids) => analyses.get(ids),
    store: (rows) => analyses.put(rows),
  }
})
afterEach(() => db.delete())

const asked = () => requests.flatMap((r) => r.takes.map((t) => t.id))

it('works out what is missing, keeps it, and next time finds it', async () => {
  const takes = takesOf(45)
  await db.takes.bulkPut(takes)
  const found = await analyseSong(host, takes, CONTEXT, OPTIONS)
  expect(found.map((a) => a.takeId)).toEqual(takes.map((t) => t.id))
  expect(requests.map((r) => r.takes.length)).toEqual([20, 20, 5])

  requests.length = 0
  expect(await analyseSong(host, takes, CONTEXT, OPTIONS)).toEqual(found)
  expect(requests).toEqual([])
})

it('works it out again after a hand change, another window, and for a take that grew', async () => {
  const takes = takesOf(2)
  await db.takes.bulkPut(takes)
  await analyseSong(host, takes, CONTEXT, OPTIONS)
  requests.length = 0

  await analyseSong(host, takes, { ...CONTEXT, hands: 'RLL' }, OPTIONS)
  expect(asked()).toEqual(['t0', 't1'])
  requests.length = 0
  await analyseSong(host, takes, { ...CONTEXT, hands: 'RLL' }, { ...OPTIONS, windowBeats: 0.3 })
  expect(asked()).toEqual(['t0', 't1'])

  requests.length = 0
  const [first, second] = takes as [Take, Take]
  const grown = [first, { ...second, end: second.end + 1 }]
  await analyseSong(host, grown, { ...CONTEXT, hands: 'RLL' }, { ...OPTIONS, windowBeats: 0.3 })
  expect(asked()).toEqual(['t1'])
})

it('waits for playback to end before each batch', async () => {
  const takes = takesOf(25)
  await db.takes.bulkPut(takes)
  const idle = vi.fn<() => Promise<void>>(() => {
    // Nothing is asked of the worker before it says so.
    expect(requests).toHaveLength(idle.mock.calls.length - 1)
    return Promise.resolve()
  })
  await analyseSong({ ...host, idle }, takes, CONTEXT, OPTIONS)
  expect(idle).toHaveBeenCalledTimes(2)
})

it('keeps nothing of a take deleted meanwhile', async () => {
  const takes = takesOf(2)
  await db.takes.put(takes[1] as Take)
  await analyseSong(host, takes, CONTEXT, OPTIONS)
  expect((await db.takeAnalyses.toArray()).map((a) => a.takeId)).toEqual(['t1'])
})

it('an analysis that cannot line a loop up leaves the stored take as it was, byte for byte', async () => {
  const random = steadyRandom(9)
  const loop = { startBar: 21, endBar: 28 }
  // The second time through is played on random keys.
  const take = playedCanon(loop, 3, 60, (_, __, pass) =>
    pass === 1 ? { midi: 50 + Math.floor(random() * 30), late: random() * 800 } : {},
  )
  const pressed = CANON.notes.filter((n) => n.bar >= 21 && n.bar <= 28).length * 3
  await db.takes.put({ ...take, input: Uint8Array.from(take.input) })
  const [stored] = await db.takes.toArray()
  if (stored === undefined) throw new Error('no take')
  const real: AnalysisHost = {
    ...host,
    analyse: ({ takes, options }) =>
      Promise.resolve(takes.map((t) => analyseTake(t, CANON, options))),
  }
  for (const keepFrom of [50, 80]) {
    const [found] = await analyseSong(real, [stored], CONTEXT, { ...OPTIONS, keepFrom })
    expect(found?.times[1]?.result).toBe('unclear')
  }
  const [after] = await db.takes.toArray()
  // As plain numbers: the database's arrays are of another realm here.
  const plain = (t: Take | undefined) => ({
    ...t,
    hands: [...(t?.hands ?? [])],
    input: [...(t?.input ?? [])],
  })
  expect(plain(after)).toEqual(plain(take))
  expect(unpackTakeInput(after?.input ?? new Uint8Array()).notes).toHaveLength(pressed)
})
