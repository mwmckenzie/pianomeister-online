import type { PracticeConfig } from './PracticeConfig'

/** Nothing of anyone's practice: all of it, as it is. What listening back opens with. */
export const PLAIN_CONFIG: PracticeConfig = {
  loop: null,
  tempoPercent: 100,
  handAudio: { right: 'on', left: 'on' },
  preRollBeats: 0,
  preRollMode: 'muted',
  metronomeMode: 'off',
}
