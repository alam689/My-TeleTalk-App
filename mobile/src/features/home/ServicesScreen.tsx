import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { api } from '../../api'
import { useLang } from '../../components/controls'
import { Icon } from '../../components/Icon'
import { EmptyState, Field, Screen, SectionHead, Text } from '../../components/ui'
import { i18n } from '../../i18n'
import { formatQuantity, toLatinDigits } from '../../i18n/format'
import { useLive } from '../../lib/useLive'
import { useNav } from '../../shell/nav'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuth } from '../auth/AuthProvider'
import { OfferCard } from '../offers/OfferCard'
import { searchText } from '../offers/search'
import { menuFor, type MenuGroup, type MenuItem } from './menu'
import { ServiceArt } from './ServiceArt'

/** Finds a service by its name in either language. */
const matches = (item: MenuItem, needle: string) =>
  (['bn', 'en'] as const).some((l) => i18n.getFixedT(l)(`item.${item.id}`).toLowerCase().includes(needle))

function useFiltered(query: string): MenuGroup[] {
  const { who } = useAuth()
  return useMemo(() => {
    const needle = query.trim().toLowerCase()
    const groups = menuFor(who)
    if (!needle) return groups
    return groups
      .map((g) => ({ ...g, items: g.items.filter((i) => matches(i, needle)) }))
      .filter((g) => g.items.length > 0)
  }, [who, query])
}

function ServiceRow({ item }: { item: MenuItem }) {
  const { t } = useTranslation()
  const { colors, space, radius, category } = useTheme()
  const nav = useNav()
  return (
    <Pressable
      onPress={() => nav.navigate(item.to.screen, item.to.id ? { id: item.to.id } : undefined)}
      accessibilityRole="button"
      accessibilityLabel={t(`item.${item.id}`)}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.s3,
        minHeight: 56,
        padding: space.s2,
        paddingRight: space.s3,
        borderRadius: radius.base,
        backgroundColor: pressed ? colors.surface2 : colors.surface,
        borderWidth: 1,
        borderColor: colors.ruleSoft,
      })}
    >
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 16,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: category(item.category).well,
        }}
      >
        <ServiceArt id={item.id} size={48} />
      </View>
      <Text weight="600" style={{ flex: 1 }}>
        {t(`item.${item.id}`)}
      </Text>
      <Icon name="chevron" size={16} color={colors.muted} />
    </Pressable>
  )
}

export function ServicesScreen() {
  const { t } = useTranslation()
  const { space } = useTheme()
  const [query, setQuery] = useState('')
  const groups = useFiltered(query)
  return (
    <Screen>
      <Field
        label={t('services.search')}
        value={query}
        onChangeText={setQuery}
        placeholder={t('services.searchHint')}
        autoCorrect={false}
        returnKeyType="search"
      />
      {groups.length === 0 ? <EmptyState icon="search" title={t('services.none')} /> : null}
      {groups.map((group) => (
        <View key={group.id} style={{ gap: space.s2 }}>
          <SectionHead title={t(`group.${group.id}`)} />
          {group.items.map((item) => (
            <ServiceRow key={item.id} item={item} />
          ))}
        </View>
      ))}
    </Screen>
  )
}

/** Services and packs from one box. */
export function SearchScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const { who } = useAuth()
  const nav = useNav()
  const { space } = useTheme()
  const [query, setQuery] = useState('')
  const offers = useLive(`offers:${who}`, () => api.getOffers())
  const words = toLatinDigits(query.trim().toLowerCase()).split(/\s+/).filter(Boolean)
  const services = useFiltered(query).flatMap((g) => g.items)
  const packs = (offers.data ?? []).filter((o) => words.every((w) => searchText(o).includes(w)))
  const count = services.length + packs.length
  return (
    <Screen>
      <Field
        label={t('search.label')}
        value={query}
        onChangeText={setQuery}
        placeholder={t('search.hint')}
        autoFocus
        autoCorrect={false}
        returnKeyType="search"
      />
      {words.length === 0 ? null : count === 0 ? (
        <EmptyState icon="search" title={t('search.none')} body={t('search.noneBody')} />
      ) : (
        <View style={{ gap: space.s2 }}>
          <Text variant="caption" tone="muted">
            {t('search.count', { n: formatQuantity(count, lang) })}
          </Text>
          {services.map((item) => (
            <ServiceRow key={item.id} item={item} />
          ))}
          {packs.map((o) => (
            <OfferCard key={o.id} offer={o} onPress={() => nav.navigate('Checkout', { id: o.id })} />
          ))}
        </View>
      )}
    </Screen>
  )
}
