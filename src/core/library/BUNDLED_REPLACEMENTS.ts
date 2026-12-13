import type { SongReplacements } from './SongReplacements'

/**
 * Milestone 12: the bundled Minuet was replaced by our own file (64 bars of 3/4 in both, so
 * bookmarks keep their bars), and Invention No. 1 was dropped. Canon in D stays as it was.
 * Ids are the files' SHA-256 (the old ones are in test-fixtures/midi).
 */
export const BUNDLED_REPLACEMENTS: SongReplacements = {
  renamed: {
    // minuet-in-g.mid (old) → minuet-in-g.mid (ours)
    '23a649ebc53696bc6ce551246cc0ef74ee99f1e1fa964d55a2997999527485ca': {
      newId: '3e7aa35de192757a7eed2c5ad2e6bbaa7d5a78da774d87cebe92cdc4d233da9a',
      sameBars: true,
    },
  },
  // invention-1.mid
  dropped: ['6fec24e88f82fd8c2aea348ac027c3baccf2cb18bc24b362176facc3d6410b9d'],
}
