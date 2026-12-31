import type { Offer } from '../../api/types'
import { i18n } from '../../i18n'
import { toLatinDigits } from '../../i18n/format'
import { offerTitle, validity } from './describe'

const cache = new Map<string, string>()

/** Both languages, Latin digits: "৩০ দিন", "30 days" and "জিবি" all match. */
export function searchText(o: Offer): string {
  const known = cache.get(o.id)
  if (known) return known
  const text = (['bn', 'en'] as const)
    .map((lang) => {
      const t = i18n.getFixedT(lang)
      return [
        offerTitle(o, t, lang),
        validity(o.days, t, lang),
        o.segment?.[lang] ?? '',
        ...o.categories.map((c) => t(`category.${c}`)),
      ].join(' ')
    })
    .join(' ')
  const plain = toLatinDigits(`${text} ${o.price}`).toLowerCase()
  cache.set(o.id, plain)
  return plain
}
