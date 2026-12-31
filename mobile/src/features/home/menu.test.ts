/// <reference types="node" />
import { readFileSync } from 'fs'
import { join } from 'path'
import type { Who } from '../../api/types'
import bn from '../../i18n/locales/bn.json'
import { allItems, DEFAULT_SHORTCUTS, menuFor, shortcutsFor } from './menu'
import { hasServiceArt } from './ServiceArt'

const KINDS: Who[] = ['prepaid', 'postpaid', 'corporate', 'guest']
const ids = (who: Who) => menuFor(who).flatMap((g) => g.items.map((i) => i.id))

it('has a drawing and a name for every service', () => {
  for (const { id } of allItems()) {
    expect([id, hasServiceArt(id)]).toEqual([id, true])
    expect(bn.item).toHaveProperty(id)
  }
})

it('opens only screens that exist, and signed-in ones only when signed in', () => {
  const source = readFileSync(join(__dirname, '../../shell/navigation.tsx'), 'utf8')
  const list = (from: string, to: string) =>
    [...source.slice(source.indexOf(from), source.indexOf(to)).matchAll(/name: '(\w+)'/g)].map((m) => m[1])
  const open = ['Offers', ...list('const OPEN', 'const SIGNED_IN')]
  const signedIn = list('const SIGNED_IN', 'const GUEST')
  const guest = list('const GUEST', 'export function RootNavigator')
  for (const who of KINDS) {
    const reachable = [...open, ...(who === 'guest' ? guest : signedIn)]
    for (const { to } of menuFor(who).flatMap((g) => g.items)) expect(reachable).toContain(to.screen)
  }
})

it('leaves out what a customer cannot use', () => {
  expect(ids('prepaid')).toEqual(expect.arrayContaining(['transfer', 'loan', 'recharge']))
  expect(ids('postpaid')).not.toEqual(expect.arrayContaining(['transfer']))
  expect(ids('corporate')).not.toContain('teleplan')
  expect(ids('guest')).not.toContain('usage')
})

it('keeps the customer’s shortcut order and drops the unusable', () => {
  expect(shortcutsFor('prepaid', ['stores', 'bills', 'internet']).map((i) => i.id)).toEqual([
    'stores',
    'internet',
  ])
  for (const who of KINDS) expect(shortcutsFor(who, DEFAULT_SHORTCUTS).length).toBeGreaterThan(1)
})
