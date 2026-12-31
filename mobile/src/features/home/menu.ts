import type { Who } from '../../api/types'
import type { IconName } from '../../components/Icon'
import type { CategoryName } from '../../theme/tokens'

/**
 * The release 1 catalogue (SRS 3.1). A service this customer cannot use is
 * absent, not greyed out: an absent one is simply not part of their plan.
 */

export interface Destination {
  screen: string
  id?: string
}

export interface MenuItem {
  id: string
  icon: IconName
  category: CategoryName
  to: Destination
  for: readonly Who[]
}

export interface MenuGroup {
  id: 'offers' | 'money' | 'help'
  items: MenuItem[]
}

const ALL: readonly Who[] = ['prepaid', 'postpaid', 'corporate', 'guest']
const SIGNED: readonly Who[] = ['prepaid', 'postpaid', 'corporate']
const PERSONAL: readonly Who[] = ['prepaid', 'postpaid', 'guest']

const item = (
  id: string,
  icon: IconName,
  category: CategoryName,
  screen: string,
  who: readonly Who[] = ALL,
  param?: string,
): MenuItem => ({ id, icon, category, to: { screen, id: param }, for: who })

const GROUPS: MenuGroup[] = [
  {
    id: 'offers',
    items: [
      item('internet', 'globe', 'mnp', 'Offers', ALL, 'internet'),
      item('minutes', 'clock', 'service', 'Offers', PERSONAL, 'minutes'),
      item('bundles', 'boxes', 'recharge', 'Offers', PERSONAL, 'bundles'),
      item('teleplan', 'grid', 'stock', 'Teleplan', PERSONAL),
      item('myOffer', 'gift', 'campaign', 'Offers', ['prepaid', 'postpaid'], 'myOffer'),
      item('cashback', 'coin', 'finance', 'Offers', PERSONAL, 'cashback'),
      item('rateCutter', 'chart', 'report', 'Offers', ['prepaid', 'guest'], 'rateCutter'),
      item('special', 'megaphone', 'campaign', 'Offers', ['prepaid', 'guest'], 'special'),
    ],
  },
  {
    id: 'money',
    items: [
      item('recharge', 'bolt', 'recharge', 'Recharge', PERSONAL),
      item('payBill', 'invoice', 'finance', 'PayBill', ['postpaid']),
      item('balance', 'wallet', 'sim', 'Balance', SIGNED),
      item('transfer', 'portOut', 'mnp', 'Transfer', ['prepaid']),
      item('loan', 'coin', 'finance', 'Loan', ['prepaid']),
      item('usage', 'chart', 'report', 'Usage', SIGNED),
      item('purchases', 'list', 'stock', 'Purchases', ['prepaid', 'postpaid', 'corporate']),
      item('bills', 'invoice', 'service', 'Bills', ['postpaid']),
      item('track', 'search', 'mnp', 'Track', ['guest']),
    ],
  },
  {
    id: 'help',
    items: [
      item('stores', 'store', 'campaign', 'Stores'),
      item('complaint', 'alert', 'service', 'Complaint', SIGNED),
      item('faq', 'help', 'mnp', 'Faq'),
      item('feedback', 'check', 'sim', 'Feedback', SIGNED),
      item('emergencyNumbers', 'shield', 'recharge', 'EmergencyNumbers'),
    ],
  },
]

export const allItems = (): MenuItem[] => GROUPS.flatMap((g) => g.items)

export const menuFor = (who: Who): MenuGroup[] =>
  GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => i.for.includes(who)) })).filter(
    (g) => g.items.length > 0,
  )

/** Shown until the customer chooses their own (HOME-08). */
export const DEFAULT_SHORTCUTS = ['internet', 'teleplan', 'bundles', 'transfer', 'bills', 'usage', 'stores']

/** In the customer's order, leaving out what this session cannot use. */
export const shortcutsFor = (who: Who, ids: readonly string[]): MenuItem[] =>
  ids.flatMap((id) => allItems().filter((i) => i.id === id && i.for.includes(who)))
