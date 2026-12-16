// @vitest-environment node
import { expect, it } from 'vitest'

import { deviceKeys } from './deviceKeys'

it('keys devices by manufacturer and name, with a suffix for identical ones', () => {
  const kawai = { manufacturer: 'Kawai', name: 'NV10S' }
  expect(deviceKeys([kawai, { manufacturer: null, name: 'NV10S' }, kawai, kawai])).toEqual([
    'Kawai|NV10S',
    '|NV10S',
    'Kawai|NV10S#2',
    'Kawai|NV10S#3',
  ])
})
