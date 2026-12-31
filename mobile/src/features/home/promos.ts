import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { Offer } from '../../api/types'
import { formatMoney, type Lang } from '../../i18n/format'
import type { PromoTone } from '../../theme/tokens'
import { useAuth } from '../auth/AuthProvider'
import { offerTitle, validity } from '../offers/describe'
import type { Destination } from './menu'

export interface Promo {
  id: string
  tone: PromoTone
  tag: string
  title: string
  body: string
  /** The figure worth seeing first. Always the server's own. */
  highlight?: string
  code?: string
  art: string
  to: Destination
}

/** Banners from the offers this customer can buy, then two for app features. */
export function usePromos(offers: Offer[] | null): Promo[] | null {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Lang
  const { who } = useAuth()
  return useMemo(() => {
    if (!offers) return null
    const tones: PromoTone[] = ['forest', 'plum', 'night', 'ember']
    const list: Promo[] = offers
      .filter((o) => o.badge || o.cashback)
      .slice(0, 4)
      .map((o, i) => ({
        id: o.id,
        tone: tones[i % tones.length]!,
        tag: t(o.badge ? `badge.${o.badge}` : 'category.cashback'),
        title: offerTitle(o, t, lang),
        body: validity(o.days, t, lang),
        highlight: formatMoney(o.price, lang),
        art: o.cashback ? 'cashback' : o.min ? 'bundles' : 'internet',
        to: { screen: 'Checkout', id: o.id },
      }))
    if (who !== 'corporate')
      list.push({
        id: 'teleplan',
        tone: 'night',
        tag: t('item.teleplan'),
        title: t('promo.planTitle'),
        body: t('promo.planBody'),
        art: 'teleplan',
        to: { screen: 'Teleplan' },
      })
    list.push({
      id: 'stores',
      tone: 'ember',
      tag: t('group.help'),
      title: t('promo.storeTitle'),
      body: t('promo.storeBody'),
      art: 'stores',
      to: { screen: 'Stores' },
    })
    return list
  }, [offers, t, lang, who])
}
