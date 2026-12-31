import { Fragment } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { LinearGradient } from 'expo-linear-gradient'
import { api } from '../../api'
import { TIERS, type Rewards } from '../../api/member'
import type { Account } from '../../api/types'
import { OfflineBanner, useLang } from '../../components/controls'
import { Icon, type IconName } from '../../components/Icon'
import { Button, Card, EmptyState, Screen, Text } from '../../components/ui'
import { applyLang } from '../../i18n'
import { formatQuantity, toBengaliDigits } from '../../i18n/format'
import { useLive } from '../../lib/useLive'
import { useNav } from '../../shell/nav'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuth } from '../auth/AuthProvider'

/** English | বাংলা, in the header of this tab. */
export function LangSwitch() {
  const { t } = useTranslation()
  const lang = useLang()
  const { colors, space, radius } = useTheme()
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={t('lang.label')}
      style={{ flexDirection: 'row', borderRadius: radius.pill, backgroundColor: colors.surface3, marginRight: space.s2 }}
    >
      {(['en', 'bn'] as const).map((id) => {
        const on = lang === id
        return (
          <Pressable
            key={id}
            onPress={() => void applyLang(id)}
            accessibilityRole="radio"
            aria-checked={on}
            accessibilityLabel={id === 'en' ? 'English' : 'বাংলা'}
            style={{
              minHeight: 44,
              justifyContent: 'center',
              paddingHorizontal: space.s3,
              borderRadius: radius.pill,
              backgroundColor: on ? colors.brand : 'transparent',
            }}
          >
            <Text variant="small" weight="600" tone={on ? 'brandInk' : 'soft'}>
              {id === 'en' ? 'English' : 'বাংলা'}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

type Row = [label: string, icon: IconName, screen: string]
/** The same items, order and groups as the reference account page (S46, S47). */
const GROUPS: Row[][] = [
  [
    ['Details', 'number', 'Balance'],
    ['Billing', 'list', 'Billing'],
    ['Methods', 'wallet', 'Methods'],
    ['AutoPay', 'refresh', 'AutoPay'],
    ['Favourites', 'heart', 'Favourites'],
    ['Bills', 'invoice', 'Bills'],
  ],
  [['Linked', 'link', 'Linked']],
  [
    ['Fnf', 'people', 'Fnf'],
    ['Refer', 'megaphone', 'Refer'],
    ['Usage', 'clock', 'Usage'],
  ],
  [
    ['Subscriptions', 'bell', 'Subscriptions'],
    ['Digital', 'box', 'Digital'],
  ],
  [
    ['Coupons', 'ticket', 'Coupons'],
    ['Settings', 'settings', 'Settings'],
    ['WhatsNew', 'compass', 'WhatsNew'],
  ],
  [['Devices', 'devices', 'Devices']],
]

export function AccountScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const { colors, space } = useTheme()
  const { session, who, signOut } = useAuth()
  const signedIn = session !== null
  const read = <T,>(work: () => Promise<T>) => () => (signedIn ? work() : Promise.resolve(null))
  const account = useLive(`account:${session?.msisdn}`, read(() => api.getAccount()))
  const profile = useLive(`profile:${session?.msisdn}`, read(() => api.getProfile()))
  const rewards = useLive(`rewards:${session?.msisdn}`, read(() => api.getRewards()))
  const links = useLive(`links:${session?.msisdn}`, read(() => api.getLinks()))

  if (!session)
    return (
      <Screen>
        <Card>
          <EmptyState icon="user" title={t('account.guestTitle')} body={t('home.signInBody')} />
          <Button label={t('login.signIn')} onPress={() => nav.navigate('Login')} />
        </Card>
        <Group rows={[['Settings', 'settings', 'Settings'], ['WhatsNew', 'compass', 'WhatsNew']]} />
      </Screen>
    )
  const linked = links.data?.filter((l) => l.state === 'linked').length ?? 0
  const count = formatQuantity(linked, lang)
  return (
    <Screen>
      <OfflineBanner />
      <MemberCard
        name={profile.data?.displayName || session.name[lang]}
        type={t(`type.${who}`)}
        msisdn={session.msisdn}
        account={account.data}
        rewards={rewards.data}
      />
      <TierBar rewards={rewards.data} />
      <Card style={{ flexDirection: 'row', paddingHorizontal: 0, gap: 0 }}>
        {(
          [
            [rewards.data ? t(`tier.${rewards.data.tier}`) : '—', 'account.tier', 'account.upgrade', 'Rewards'],
            [rewards.data ? formatQuantity(rewards.data.points, lang) : '—', 'account.points', 'account.details', 'Rewards'],
            [t('account.linkedCount', { n: count }), 'account.linked', 'account.switch', 'Linked'],
          ] as const
        ).map(([value, label, action, screen], i) => (
          <Pressable
            key={label}
            onPress={() => nav.navigate(screen)}
            accessibilityRole="button"
            accessibilityLabel={`${t(label)}: ${value}. ${t(action)}`}
            style={({ pressed }) => ({
              flex: 1,
              paddingHorizontal: space.s3,
              gap: 2,
              borderLeftWidth: i ? StyleSheet.hairlineWidth : 0,
              borderColor: colors.rule,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Text variant="small" weight="700">
              {value}
            </Text>
            <Text variant="caption" tone="muted">
              {t(label)}
            </Text>
            <Text variant="caption" weight="700" tone="brand">
              {t(action)}
            </Text>
          </Pressable>
        ))}
      </Card>
      {GROUPS.map((rows) => (
        <Group key={rows[0]![0]} rows={rows} linked={count} />
      ))}
      <Button label={t('account.signOut')} variant="danger" onPress={signOut} />
    </Screen>
  )
}

function Group({ rows, linked }: { rows: Row[]; linked?: string }) {
  const { t } = useTranslation()
  const { colors, space } = useTheme()
  const nav = useNav()
  return (
    <Card style={{ paddingVertical: space.s1, gap: 0 }}>
      {rows.map(([id, icon, screen], i) => {
        const label = t(`account.${id}`, { n: linked })
        return (
          <Fragment key={id}>
            {i ? <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.rule }} /> : null}
            <Pressable
              testID={`menu-${id}`}
              onPress={() => nav.navigate(screen)}
              accessibilityRole="button"
              accessibilityLabel={label}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.s3,
                minHeight: 60,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: colors.brandWash,
                }}
              >
                <Icon name={icon} size={20} color={colors.brand} />
              </View>
              <Text style={{ flex: 1 }}>{label}</Text>
              <Icon name="chevron" size={16} color={colors.muted} />
            </Pressable>
          </Fragment>
        )
      })}
    </Card>
  )
}

function MemberCard({
  name,
  msisdn,
  type,
  account,
  rewards,
}: {
  name: string
  msisdn: string
  type: string
  account: Account | null
  rewards: Rewards | null
}) {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const { colors, space, radius } = useTheme()
  const since = account
    ? new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', { month: 'short', year: 'numeric' }).format(
        new Date(account.joined),
      )
    : '—'
  return (
    <LinearGradient
      colors={[colors.brandPanel, colors.brandPanel]}
      style={{ borderRadius: radius.lg, padding: space.s4, gap: space.s3, overflow: 'hidden' }}
    >
      <View pointerEvents="none" style={{ position: 'absolute', right: -30, bottom: -50, opacity: 0.35 }}>
        <Icon name="star" size={210} color={colors.accentYellow} />
      </View>
      <View>
        <Text variant="title" tone="onBrand">
          {name}
        </Text>
        <Text tone="onBrand" identifier>
          {msisdn}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.s2 }}>
        <Text variant="heading" weight="700" style={{ color: colors.accentYellow }}>
          {rewards ? t('account.member', { tier: t(`tier.${rewards.tier}`) }) : ' '}
        </Text>
        <Pressable
          onPress={() => nav.navigate('Rewards')}
          accessibilityRole="button"
          style={{
            minHeight: 44,
            justifyContent: 'center',
            paddingHorizontal: space.s4,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: colors.onBrand,
            backgroundColor: colors.brandPanel,
          }}
        >
          <Text variant="small" weight="600" tone="onBrand">
            {t('account.rewards')}
          </Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <Text variant="caption" tone="onBrand">
            {t('account.since')}
          </Text>
          <Text variant="small" weight="600" tone="onBrand">
            {since}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s2 }}>
          <Text variant="small" tone="onBrand">
            {type}
          </Text>
          {account ? (
            <View style={{ paddingHorizontal: space.s2, borderRadius: 6, backgroundColor: colors.accentYellow }}>
              <Text variant="small" weight="700" style={{ color: '#26352e' }}>
                {lang === 'bn' ? `${toBengaliDigits(account.network[0]!)}জি` : account.network}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </LinearGradient>
  )
}

/** Where the customer stands among the tiers, and how far to the next. */
function TierBar({ rewards }: { rewards: Rewards | null }) {
  const { t } = useTranslation()
  const { colors, space } = useTheme()
  const at = TIERS.findIndex((x) => x.id === rewards?.tier)
  const next = TIERS[at + 1]
  const here = TIERS[at]
  const part = rewards && here && next ? (rewards.earned - here.at) / (next.at - here.at) : 0
  // Each name sits in its own quarter, so the star starts above the tier's name.
  const fill = at < 0 ? 0 : Math.min(0.96, (at + 0.5 + part) / TIERS.length)
  const width = `${Math.round(fill * 100)}%` as const
  return (
    <View accessible accessibilityLabel={rewards ? t('account.member', { tier: t(`tier.${rewards.tier}`) }) : ''}>
      <View style={{ height: 32, justifyContent: 'center' }}>
        <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.surface3 }}>
          <View style={{ height: 10, width, borderRadius: 5, backgroundColor: colors.brand }} />
        </View>
        <View
          style={{
            position: 'absolute',
            left: width,
            marginLeft: -15,
            width: 30,
            height: 30,
            borderRadius: 15,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.accentYellow,
          }}
        >
          <Icon name="star" size={20} color="#26352e" />
        </View>
      </View>
      <View style={{ flexDirection: 'row', marginTop: space.s1 }}>
        {TIERS.map(({ id }) => (
          <Text
            key={id}
            variant="caption"
            center
            weight={id === rewards?.tier ? '700' : '400'}
            tone={id === rewards?.tier ? 'brand' : 'soft'}
            style={{ flex: 1 }}
          >
            {t(`tier.${id}`)}
          </Text>
        ))}
      </View>
    </View>
  )
}
