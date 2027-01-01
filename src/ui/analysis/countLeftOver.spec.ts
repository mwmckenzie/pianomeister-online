import { expect, it, vi } from 'vitest'

import { countLeftOver } from './countLeftOver'

function run(overrides: Partial<Parameters<typeof countLeftOver>[0]> = {}) {
  const log: string[] = []
  const options = {
    songs: () => {
      log.push('songs')
      return Promise.resolve(['a', 'b'])
    },
    idle: () => {
      log.push('idle')
      return Promise.resolve()
    },
    wanted: () => true,
    count: (songId: string) => {
      log.push(songId)
      return Promise.resolve()
    },
    onFailed: vi.fn<(songId: string, error: unknown) => void>(),
    ...overrides,
  }
  return { log, options, done: countLeftOver(options) }
}

it('waits for the browser to be idle before it looks, and before each song', async () => {
  const { log, done } = run()
  await done
  expect(log).toEqual(['idle', 'songs', 'idle', 'a', 'idle', 'b'])
})

it('goes on after a song that fails, and reports it', async () => {
  const counted: string[] = []
  const gone = new Error('gone')
  const { options, done } = run({
    count: (songId) => {
      if (songId === 'a') return Promise.reject(gone)
      counted.push(songId)
      return Promise.resolve()
    },
  })
  await done
  expect(counted).toEqual(['b'])
  expect(options.onFailed).toHaveBeenCalledExactlyOnceWith('a', gone)
})

it('stops once its songs are no longer wanted', async () => {
  const counted: string[] = []
  const { done } = run({
    wanted: () => counted.length === 0,
    count: (songId) => {
      counted.push(songId)
      return Promise.resolve()
    },
  })
  await done
  expect(counted).toEqual(['a'])
})
