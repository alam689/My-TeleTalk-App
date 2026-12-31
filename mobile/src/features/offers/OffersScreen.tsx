import { useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { api } from '../../api'
import type { CategoryId, Offer } from '../../api/types'
import { Chips, OfflineBanner, useLang } from '../../components/controls'
import { Banner, Button, EmptyState, Field, ResourceView, Screen } from '../../components/ui'
import { formatMoney, toLatinDigits } from '../../i18n/format'
import { useLive } from '../../lib/useLive'
import { useNav } from '../../shell/nav'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuth } from '../auth/AuthProvider'
import { validity } from './describe'
import { OfferCard } from './OfferCard'
import { searchText } from './search'

const CATEGORIES: CategoryId[] = [
  'best',
  'internet',
  'minutes',
  'bundles',
  'myOffer',
  'cashback',
  'rateCutter',
  'special',
]
type Sort = 'none' | 'low' | 'high'
const BANDS = { under: [0, 99], middle: [100, 300], over: [301, Infinity] } as const
type Band = keyof typeof BANDS

export function OffersScreen({ route }: { route?: { params?: { id?: CategoryId } } }) {
  const { t } = useTranslation()
  const lang = useLang()
  const { space } = useTheme()
  const { who } = useAuth()
  const nav = useNav()
  const offers = useLive(`offers:${who}`, () => api.getOffers())
  const [category, setCategory] = useState<CategoryId>('best')
  const [query, setQuery] = useState('')
  const [days, setDays] = useState(0)
  const [band, setBand] = useState<Band | null>(null)
  const [sort, setSort] = useState<Sort>('none')

  // A service tile opens this tab on its own category, even when it is mounted.
  useEffect(() => {
    if (!route?.params?.id) return
    setCategory(route.params.id)
    setQuery('')
    setDays(0)
    setBand(null)
  }, [route?.params])

  const shown = useMemo(() => {
    const words = toLatinDigits(query.trim().toLowerCase()).split(/\s+/).filter(Boolean)
    const list = (offers.data ?? []).filter((o: Offer) => {
      const inQuery = words.length
        ? words.every((w) => searchText(o).includes(w))
        : o.categories.includes(category)
      const inBand = !band || (o.price >= BANDS[band][0] && o.price <= BANDS[band][1])
      return inQuery && inBand && (!days || o.days === days)
    })
    return sort === 'none'
      ? list
      : [...list].sort((a, b) => (sort === 'low' ? a.price - b.price : b.price - a.price))
  }, [offers.data, query, category, band, days, sort])

  const clear = () => {
    setQuery('')
    setDays(0)
    setBand(null)
    setSort('none')
    setCategory('best')
  }
  const names = who === 'corporate' ? CATEGORIES.slice(0, 2) : CATEGORIES
  const money = (n: number) => formatMoney(n, lang).replace(/[.][0০]{2}$/, '')

  return (
    <Screen>
      <OfflineBanner />
      <Field
        label={t('offers.search')}
        value={query}
        onChangeText={setQuery}
        placeholder={t('offers.searchHint')}
        autoCorrect={false}
        returnKeyType="search"
      />
      <Chips
        scroll
        value={query ? null : category}
        items={names.map((id) => ({ id, label: t(`category.${id}`) }))}
        onChange={(id) => {
          setCategory(id)
          setQuery('')
        }}
      />
      {who === 'corporate' ? <Banner tone="brand" icon="help" text={t('offers.company')} /> : null}
      <View style={{ gap: space.s2 }}>
        <Chips
          scroll
          value={days}
          onChange={setDays}
          items={[0, 7, 30].map((d) => ({ id: d, label: d ? validity(d, t, lang) : t('offers.anyLength') }))}
        />
        <Chips
          scroll
          value={band}
          onChange={(id) => setBand(band === id ? null : id)}
          items={[
            { id: 'under', label: t('offers.under', { a: money(100) }) },
            { id: 'middle', label: t('offers.between', { a: money(100), b: money(300) }) },
            { id: 'over', label: t('offers.over', { a: money(300) }) },
          ]}
        />
        <Chips
          scroll
          value={sort}
          onChange={(id) => setSort(sort === id ? 'none' : id)}
          items={[
            { id: 'low', label: t('offers.low') },
            { id: 'high', label: t('offers.high') },
          ]}
        />
      </View>
      <ResourceView state={offers} emptyTitle={t('offers.none')} onRetry={offers.reload}>
        {() =>
          shown.length ? (
            <View style={{ gap: space.s2 }}>
              {shown.map((o) => (
                <OfferCard key={o.id} offer={o} onPress={() => nav.navigate('Checkout', { id: o.id })} />
              ))}
            </View>
          ) : (
            <View>
              <EmptyState icon="gift" title={t('offers.none')} body={t('offers.noneBody')} />
              <Button label={t('offers.showBest')} variant="secondary" onPress={clear} />
            </View>
          )
        }
      </ResourceView>
      {who === 'corporate' ? null : (
        <Button
          label={t('promo.planTitle')}
          icon="grid"
          variant="secondary"
          onPress={() => nav.navigate('Teleplan')}
        />
      )}
    </Screen>
  )
}

