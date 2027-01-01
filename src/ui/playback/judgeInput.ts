import { anchorOf } from '@/core/play/anchorOf'
import { LiveMatcher } from '@/core/play/LiveMatcher'

import { useListenBackStore } from '../stores/listenBackStore'
import { useListeningStore } from '../stores/listeningStore'
import { useSettingsStore } from '../stores/settingsStore'
import { usePlayingAlongStore } from '../stores/playingAlongStore'
import { keysOfSong } from './keysOfSong'
import type { PlaybackSession } from './PlaybackSession'

let attached: PlaybackSession | null = null

/**
 * The two optional effects (milestone 17): each press is judged as it comes and the verdict put on
 * the bus. With both off, nothing in the app works out whether a note was right.
 */
export function judgeInput(session: PlaybackSession): void {
  if (attached === session) return
  attached = session
  const settings = useSettingsStore()
  const playingAlong = usePlayingAlongStore()
  const listening = useListeningStore()
  const listenBack = useListenBackStore()
  const { bus, transport } = session
  const matcher = new LiveMatcher(transport)

  bus.on('timelineChange', ({ reason }) => {
    const anchor = anchorOf(transport, reason)
    if (anchor !== null) matcher.anchor(anchor)
  })
  bus.on('passStart', () => {
    const anchor = anchorOf(transport, 'wrap')
    if (anchor !== null) matcher.anchor(anchor)
  })
  bus.on('inputNoteOn', ({ midi, atMs }) => {
    const { rightNotes, wrongKeys, inputOffset, matchWindow } = settings.settings.midi
    const { song } = session
    if ((!rightNotes && !wrongKeys) || song === null) return
    if (listening.active || listenBack.current !== null) return
    if (transport.state !== 'playing') return
    // After a stall the transport may not have wrapped yet; matching needs where it really is.
    transport.update()
    const played = session.heardAt(atMs) - inputOffset / 1000
    const verdict = matcher.press(
      midi,
      played,
      keysOfSong(song),
      playingAlong.practising ?? 'both',
      matchWindow / 100,
    )
    if (verdict === 'right' ? rightNotes : verdict === 'wrong' && wrongKeys) {
      bus.emit('inputVerdict', { midi, verdict: verdict as 'right' | 'wrong' })
    }
  })
}
