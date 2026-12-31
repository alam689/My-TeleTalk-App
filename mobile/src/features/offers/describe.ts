import type { TFunction } from 'i18next'
import type { Offer, Order } from '../../api/types'
import { formatMoney, formatQuantity, type Lang } from '../../i18n/format'

/** "10 GB + 300 minutes": the contents are the name. */
export function offerTitle(o: Pick<Offer, 'gb' | 'min' | 'sms' | 'rate'>, t: TFunction, lang: Lang) {
  const n = (value: number) => formatQuantity(value, lang)
  return [
    o.gb && t('pack.gb', { n: n(o.gb) }),
    o.min && t('pack.min', { n: n(o.min) }),
    o.sms && t('pack.sms', { n: n(o.sms) }),
    o.rate && t('pack.rate', { price: formatMoney(o.rate, lang) }),
  ]
    .filter(Boolean)
    .join(' + ')
}

export const validity = (days: number, t: TFunction, lang: Lang) =>
  t(days === 1 ? 'pack.day' : 'pack.days', { n: formatQuantity(days, lang) })

export const orderTitle = (o: Order, t: TFunction, lang: Lang) =>
  o.kind === 'pack' && o.offer ? offerTitle(o.offer, t, lang) : t(`order.${o.kind}`)
