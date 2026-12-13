// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { creditsLine } from './creditsLine'

describe('creditsLine', () => {
  it('names the piece, the file, the source with its link, the licence and the rest', () => {
    expect(
      creditsLine({
        fileName: 'swedish-dance-1.mid',
        title: 'Swedish Dance No. 1',
        composer: 'Traditional (Swedish, 1814)',
        source: {
          from: 'mutopia',
          url: 'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=815',
          licence: 'CC-BY-2.5',
          licenceUrl: 'https://creativecommons.org/licenses/by/2.5/',
          attribution: 'Typeset by Erik Sjölund for the Mutopia Project',
          edition: 'Traditioner af Swenska Folk-Dansar, 1st part, 1814',
          changes: null,
        },
      }),
    ).toBe(
      '- **Swedish Dance No. 1**, Traditional (Swedish, 1814) (`swedish-dance-1.mid`). From the Mutopia Project: <https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=815>. Licence: [CC BY 2.5](https://creativecommons.org/licenses/by/2.5/). Attribution: Typeset by Erik Sjölund for the Mutopia Project. Edition: Traditioner af Swenska Folk-Dansar, 1st part, 1814.',
    )
  })

  it('leaves out what an entry of our own has none of', () => {
    expect(
      creditsLine({
        fileName: 'canon-in-d.mid',
        title: 'Canon in D',
        composer: 'Johann Pachelbel',
        source: {
          from: 'ours',
          url: '',
          licence: 'CC0-1.0',
          licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
          attribution: 'PianoMeister',
          edition: null,
          changes: null,
        },
      }),
    ).toBe(
      '- **Canon in D**, Johann Pachelbel (`canon-in-d.mid`). Made for PianoMeister. Licence: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Attribution: PianoMeister.',
    )
  })
})
