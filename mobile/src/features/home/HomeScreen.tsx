import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useIsFocused } from '@react-navigation/native'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { api } from '../../api'
import type { Offer, Plan } from '../../api/types'
import { BrandBand } from '../../components/BrandBand'
import { Chips, OfflineBanner, Sheet, useLang } from '../../components/controls'
import { Icon } from '../../components/Icon'
import { Banner, Button, Card, IconButton, ListRow, SectionHead, Text } from '../../components/ui'
import { formatMoney, formatQuantity } from '../../i18n/format'
import { logger } from '../../lib/logger'
import { isOnline } from '../../lib/net'
import { prefs, PrefKeys } from '../../lib/storage'
import { useLive } from '../../lib/useLive'
import { useNav } from '../../shell/nav'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuth } from '../auth/AuthProvider'
import { offerTitle, validity } from '../offers/describe'
import { OfferCard } from '../offers/OfferCard'
import { BuyQuote } from '../offers/PlanBuilder'
import { BalanceCard, DueStrip, FeatureRow } from './HomeCards'
import { menuFor, shortcutsFor, type Destination, type MenuItem } from './menu'
import { PromoSlot } from './PromoBanner'
import { PromoCarousel } from './PromoCarousel'
import { usePromos } from './promos'
import { ServiceArt } from './ServiceArt'
import { useShortcuts } from './shortcuts'

/**
 * Teletalk One's home, turned to face the customer: the brand band, the
 * account strip riding on it, the balance, then everything the app can do as a
 * grouped grid with a banner between groups.
 *
 * The whole screen is one scroll view; the strip overlaps the band with a
 * negative margin, which clips if the band is a sibling above the scroller.
 */
export function HomeScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const { colors, space, radius, category } = useTheme()
  const insets = useSafeAreaInsets()
  const nav = useNav()
  const focused = useIsFocused()
  const { who, session } = useAuth()
  const guest = who === 'guest'

  const account = useLive(`account:${who}`, () => (guest ? Promise.resolve(null) : api.getAccount()))
  const profile = useLive(`profile:${who}`, () => (guest ? Promise.resolve(null) : api.getProfile()))
  const notices = useLive(`notices:${who}`, () => (guest ? Promise.resolve([]) : api.getNotices()))
  const offers = useLive(`offers:${who}`, () => api.getOffers())
  const consents = useLive(`consents:${who}`, () => (guest ? Promise.resolve(null) : api.getConsents()))
  const personal = !!consents.data?.personal.given
  const promos = usePromos(offers.data)
  const unread = notices.data?.filter((n) => n.unread).length ?? 0

  const chosen = useShortcuts()
  const shortcuts = useMemo(() => shortcutsFor(who, chosen), [who, chosen])
  const groups = useMemo(() => menuFor(who), [who])
  const [refreshing, setRefreshing] = useState(false)

  const go = useCallback(
    (to: Destination) => nav.navigate(to.screen, to.id ? { id: to.id } : undefined),
    [nav],
  )
  const refresh = () => {
    // The offline banner already says why nothing changes.
    if (!isOnline()) return
    if (guest) return offers.reload()
    setRefreshing(true)
    api
      .refreshAccount()
      .catch((err: unknown) => logger.warn('refresh failed', { err }))
      .finally(() => setRefreshing(false))
  }
  const best = (offers.data ?? [])
    .filter((o) => o.categories.includes('best') || (personal && o.categories.includes('myOffer')))
    .slice(0, 4)

  return (
    <ScrollView
      testID="home"
      style={{ flex: 1, backgroundColor: colors.paper }}
      contentContainerStyle={{ paddingBottom: space.s8 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refresh}
          tintColor={colors.brand}
          progressViewOffset={insets.top}
        />
      }
    >
      {focused ? <StatusBar style="light" /> : null}
      <BrandBand />

      <View
        style={{
          // Above the band: a gradient paints over a later sibling on web and Android.
          zIndex: 1,
          elevation: 2,
          marginTop: -space.s5,
          marginHorizontal: space.s3,
          paddingVertical: space.s3,
          paddingLeft: space.s4,
          paddingRight: space.s2,
          borderTopLeftRadius: radius.lg,
          borderTopRightRadius: radius.lg,
          backgroundColor: colors.brandPanel,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.s2,
        }}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(255,255,255,0.18)',
          }}
        >
          <Icon name="user" size={24} color={colors.onBrand} />
        </View>
        <View style={{ flex: 1, marginLeft: space.s1 }}>
          <Text weight="700" tone="onBrand" numberOfLines={1}>
            {session ? profile.data?.displayName || session.name[lang] : t('home.guest')}
          </Text>
          <Text variant="caption" identifier={!!session} style={{ color: colors.onBrandSoft }}>
            {session ? session.msisdn : t('home.guestNote')}
          </Text>
        </View>
        <IconButton
          name="search"
          label={t('item.search')}
          color={colors.onBrand}
          onPress={() => nav.navigate('Search')}
        />
        {guest ? null : (
          <View>
            <IconButton
              name="bell"
              label={t('home.notices', { n: formatQuantity(unread, lang) })}
              color={colors.onBrand}
              onPress={() => nav.navigate('Notices')}
            />
            {unread ? (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: 2,
                  right: 2,
                  minWidth: 20,
                  paddingHorizontal: 4,
                  borderRadius: 10,
                  alignItems: 'center',
                  backgroundColor: colors.accentYellow,
                }}
              >
                <Text variant="caption" weight="700" style={{ color: '#26352e', lineHeight: 20 }}>
                  {formatQuantity(unread, lang)}
                </Text>
              </View>
            ) : null}
          </View>
        )}
      </View>

      {guest ? (
        <Card
          style={{
            marginHorizontal: space.s3,
            borderTopLeftRadius: 0,
            borderTopRightRadius: 0,
          }}
        >
          <Text weight="700">{t('home.signInTitle')}</Text>
          <Text variant="small" tone="muted">
            {t('home.signInBody')}
          </Text>
          <Button label={t('login.signIn')} onPress={() => nav.navigate('Login')} />
        </Card>
      ) : (
        <BalanceCard account={account.data} onOpen={go} onRefresh={refresh} />
      )}

      {account.error ? (
        <View style={{ padding: space.s3 }}>
          <Banner tone="danger" icon="alert" text={t(account.error)} />
        </View>
      ) : null}
      {account.data?.due ? <DueStrip due={account.data.due} onOpen={go} /> : null}
      <View style={{ paddingHorizontal: space.s3, paddingTop: space.s3 }}>
        <OfflineBanner />
      </View>

      {shortcuts.length ? (
        <View style={{ marginHorizontal: space.s4, marginTop: space.s2 }}>
          <SectionHead
            title={t('home.shortcuts')}
            action={
              <Button
                label={t('home.edit')}
                variant="ghost"
                block={false}
                style={{ paddingHorizontal: space.s2 }}
                onPress={() => nav.navigate('Shortcuts')}
              />
            }
          />
        </View>
      ) : (
        <View style={{ margin: space.s3 }}>
          <Button
            label={t('home.addShortcuts')}
            icon="plus"
            variant="secondary"
            onPress={() => nav.navigate('Shortcuts')}
          />
        </View>
      )}
      <FeatureRow items={shortcuts} onOpen={go} />

      <View style={{ marginTop: space.s4 }}>
        <PromoCarousel promos={promos} active={focused} onOpen={go} />
      </View>

      <View style={{ marginHorizontal: space.s3, marginTop: space.s4, gap: space.s2 }}>
        <ListRow
          icon="megaphone"
          title={t('item.whatsNew')}
          subtitle={t('home.whatsNew')}
          onPress={() => nav.navigate('WhatsNew')}
        />
      </View>

      {best.length ? (
        <View style={{ marginHorizontal: space.s3, marginTop: space.s5, gap: space.s2 }}>
          <SectionHead title={t(personal ? 'home.recommended' : 'category.best')} />
          {best.map((o) => (
            <OfferCard key={o.id} offer={o} onPress={() => go({ screen: 'Checkout', id: o.id })} />
          ))}
        </View>
      ) : null}

      {offers.data ? <QuickPacks offers={offers.data} onOpen={go} /> : null}
      {who === 'corporate' ? null : <PlanPreview onAll={() => nav.navigate('Teleplan')} />}

      {groups.map((group, index) => (
        <View key={group.id} style={{ marginTop: space.s5 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.s3,
              marginHorizontal: space.s4,
              marginBottom: space.s2,
            }}
          >
            <Text variant="small" weight="700" tone="soft">
              {t(`group.${group.id}`)}
            </Text>
            <View
              style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.rule }}
            />
          </View>
          <View
            style={{
              marginHorizontal: space.s3,
              borderRadius: radius.xl,
              backgroundColor: colors.surface,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: colors.ruleSoft,
              overflow: 'hidden',
              flexDirection: 'row',
              flexWrap: 'wrap',
            }}
          >
            {group.items.map((item, i) => (
              <Cell
                key={item.id}
                item={item}
                index={i}
                total={group.items.length}
                well={category(item.category).well}
                onPress={() => go(item.to)}
              />
            ))}
          </View>
          {index < groups.length - 1 ? (
            <View style={{ marginHorizontal: space.s3, marginTop: space.s4 }}>
              <PromoSlot promos={promos} slot={index + 1} onOpen={go} />
            </View>
          ) : null}
        </View>
      ))}

      {/* Not an advert: the one message that prevents the commonest fraud. */}
      <View
        style={{
          margin: space.s3,
          marginTop: space.s5,
          padding: space.s4,
          borderRadius: radius.lg,
          backgroundColor: colors.brandWash,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.s3,
        }}
      >
        <Icon name="shield" size={28} color={colors.brand} />
        <Text variant="small" tone="brand" weight="600" style={{ flex: 1 }}>
          {t('home.otpNotice')}
        </Text>
      </View>
      {who === 'corporate' || !consents.data?.marketing.given ? null : <DailyPromo offers={offers.data} active={focused} onOpen={go} />}
    </ScrollView>
  )
}

/** Three kinds of pack that open in place (HOME-06). */
function QuickPacks({ offers, onOpen }: { offers: Offer[]; onOpen: (to: Destination) => void }) {
  const { t } = useTranslation()
  const lang = useLang()
  const { space } = useTheme()
  const [open, setOpen] = useState<string | null>(null)
  const kinds = (['internet', 'minutes', 'bundles'] as const)
    .map((id) => ({ id, list: offers.filter((o) => o.categories.includes(id)).slice(0, 3) }))
    .filter((k) => k.list.length)
  const list = kinds.find((k) => k.id === open)?.list ?? []
  return (
    <View style={{ marginHorizontal: space.s3, marginTop: space.s5 }}>
      <Card>
        <Text weight="700">{t('home.quick')}</Text>
        <Chips
          value={open}
          items={kinds.map((k) => ({ id: k.id, label: t(`category.${k.id}`) }))}
          onChange={(id) => setOpen(open === id ? null : id)}
        />
        {list.map((o) => (
          <ListRow
            key={o.id}
            title={offerTitle(o, t, lang)}
            subtitle={validity(o.days, t, lang)}
            right={formatMoney(o.price, lang)}
            rightTone="brand"
            onPress={() => onOpen({ screen: 'Checkout', id: o.id })}
          />
        ))}
      </Card>
    </View>
  )
}

/** Teleplan in one row, priced by the server as it changes (HOME-10). */
function PlanPreview({ onAll }: { onAll: () => void }) {
  const { t } = useTranslation()
  const lang = useLang()
  const { space } = useTheme()
  const [plan, setPlan] = useState<Plan>({ days: 7, gb: 5, min: 50, sms: 0 })
  return (
    <View style={{ marginHorizontal: space.s3, marginTop: space.s4 }}>
      <Card>
        <Text weight="700">{t('promo.planTitle')}</Text>
        <Text variant="caption" tone="muted">
          {offerTitle({ min: plan.min }, t, lang)} · {validity(plan.days, t, lang)}
        </Text>
        <Chips
          scroll
          value={plan.gb}
          items={[1, 5, 10, 20].map((gb) => ({
            id: gb,
            label: t('pack.gb', { n: formatQuantity(gb, lang) }),
          }))}
          onChange={(gb) => setPlan({ ...plan, gb })}
        />
        <BuyQuote plan={plan} />
        <Button label={t('plan.all')} variant="ghost" onPress={onAll} />
      </Card>
    </View>
  )
}

/** At most one a day, and always dismissible (HOME-09). */
function DailyPromo({
  offers,
  active,
  onOpen,
}: {
  offers: Offer[] | null
  /** Home stays mounted under other screens, and must not interrupt them. */
  active: boolean
  onOpen: (to: Destination) => void
}) {
  const { t } = useTranslation()
  const lang = useLang()
  const [open, setOpen] = useState(false)
  const offer = offers?.find((o) => o.badge === 'value')
  const ready = !!offer && active
  useEffect(() => {
    const today = new Date().toDateString()
    if (!ready || prefs.get(PrefKeys.promoDay) === today) return
    prefs.set(PrefKeys.promoDay, today)
    setOpen(true)
  }, [ready])
  if (!offer) return null
  return (
    <Sheet visible={open && active} title={t('badge.value')} onClose={() => setOpen(false)}>
      <View style={{ alignItems: 'center' }}>
        <ServiceArt id="bundles" size={128} />
      </View>
      <Text variant="title" center>
        {offerTitle(offer, t, lang)}
      </Text>
      <Text center tone="muted">
        {validity(offer.days, t, lang)} · {formatMoney(offer.price, lang)}
      </Text>
      <Button
        label={t('home.seePack')}
        onPress={() => {
          setOpen(false)
          onOpen({ screen: 'Checkout', id: offer.id })
        }}
      />
      <Button label={t('home.notNow')} variant="ghost" onPress={() => setOpen(false)} />
    </Sheet>
  )
}

function Cell({
  item,
  index,
  total,
  well,
  onPress,
}: {
  item: MenuItem
  index: number
  total: number
  well: string
  onPress: () => void
}) {
  const { t } = useTranslation()
  const { colors, space } = useTheme()
  // Each cell draws its own dividers, so no line runs out into empty space.
  const lastColumn = index % 3 === 2 || index === total - 1
  const lastRow = Math.floor(index / 3) === Math.ceil(total / 3) - 1
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t(`item.${item.id}`)}
      style={({ pressed }) => ({
        flexBasis: '33.33%',
        alignItems: 'center',
        gap: space.s2,
        paddingVertical: space.s3,
        paddingHorizontal: space.s2,
        backgroundColor: pressed ? colors.surface2 : 'transparent',
        borderRightWidth: lastColumn ? 0 : StyleSheet.hairlineWidth,
        borderBottomWidth: lastRow ? 0 : StyleSheet.hairlineWidth,
        borderColor: colors.ruleSoft,
      })}
    >
      <LinearGradient
        colors={[colors.surface2, well]}
        style={{
          alignSelf: 'stretch',
          height: 80,
          borderRadius: 16,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ServiceArt id={item.id} size={66} />
      </LinearGradient>
      <Text variant="caption" weight="600" center numberOfLines={2}>
        {t(`item.${item.id}`)}
      </Text>
    </Pressable>
  )
}
