import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { LinearGradient } from 'expo-linear-gradient'
import type { Account, PackKind } from '../../api/types'
import { useLang } from '../../components/controls'
import { Icon } from '../../components/Icon'
import { Button, IconButton, Text } from '../../components/ui'
import { formatDate, formatMoney, formatQuantity, formatTime } from '../../i18n/format'
import { useTheme } from '../../theme/ThemeProvider'
import type { Destination, MenuItem } from './menu'
import { ServiceArt } from './ServiceArt'

type Go = (to: Destination) => void

export const leftOf = (account: Account, kind: PackKind) =>
  Math.round(account.packs.filter((p) => p.kind === kind).reduce((n, p) => n + p.left, 0) * 100) / 100

/** What can be spent, large, beside the button that adds to it. */
export function BalanceCard({
  account,
  onOpen,
  onRefresh,
}: {
  account: Account | null
  onOpen: Go
  onRefresh: () => void
}) {
  const { t } = useTranslation()
  const lang = useLang()
  const { colors, space, radius } = useTheme()
  const prepaid = account?.type === 'prepaid'
  const kinds: PackKind[] = ['data', 'voice', 'sms']

  return (
    <View
      style={{
        marginHorizontal: space.s3,
        padding: space.s4,
        gap: space.s3,
        borderBottomLeftRadius: radius.lg,
        borderBottomRightRadius: radius.lg,
        backgroundColor: colors.surface,
        borderWidth: StyleSheet.hairlineWidth,
        borderTopWidth: 0,
        borderColor: colors.ruleSoft,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: space.s3,
        }}
      >
        <Pressable
          testID="balance"
          onPress={() => onOpen({ screen: 'Balance', id: 'main' })}
          accessibilityRole="button"
        >
          <Text variant="caption" tone="muted">
            {t(prepaid || !account ? 'balance.main' : 'balance.available')}
          </Text>
          <Text variant="title" tone="brand">
            {account ? formatMoney(account.available, lang) : '—'}
          </Text>
        </Pressable>
        {account && account.type !== 'corporate' ? (
          <Button
            label={t(prepaid ? 'item.recharge' : 'item.payBill')}
            icon="bolt"
            block={false}
            onPress={() => onOpen({ screen: prepaid ? 'Recharge' : 'PayBill' })}
            style={{ borderRadius: radius.pill, paddingHorizontal: space.s4 }}
          />
        ) : null}
      </View>
      <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.rule }} />
      <View style={{ flexDirection: 'row', gap: space.s2 }}>
        {kinds.map((kind) => (
          <Pressable
            key={kind}
            testID={`left-${kind}`}
            onPress={() => onOpen({ screen: 'Balance', id: kind })}
            accessibilityRole="button"
            style={({ pressed }) => ({ flex: 1, minHeight: 44, opacity: pressed ? 0.6 : 1 })}
          >
            <Text variant="caption" tone="muted">
              {t(`kind.${kind}`)}
            </Text>
            <Text variant="small" weight="700">
              {account ? t(`unit.${kind}`, { n: formatQuantity(leftOf(account, kind), lang) }) : '—'}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: -space.s2 }}>
        <Text variant="caption" tone="muted" style={{ flex: 1 }}>
          {account ? t('balance.updated', { time: formatTime(account.updatedAt, lang) }) : ' '}
        </Text>
        <IconButton name="refresh" label={t('balance.refresh')} onPress={onRefresh} />
      </View>
    </View>
  )
}

/** Absent when nothing is owed. */
export function DueStrip({ due, onOpen }: { due: { amount: number; by: string }; onOpen: Go }) {
  const { t } = useTranslation()
  const lang = useLang()
  const { colors, space, radius } = useTheme()
  if (due.amount <= 0) return null
  const title = t('bill.dueTitle', { amount: formatMoney(due.amount, lang) })
  const detail = t('bill.dueBy', { date: formatDate(due.by, lang) })
  return (
    <Pressable
      testID="due-strip"
      onPress={() => onOpen({ screen: 'PayBill' })}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      style={({ pressed }) => ({
        marginHorizontal: space.s3,
        marginTop: space.s3,
        paddingVertical: space.s3,
        paddingHorizontal: space.s4,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.s3,
        borderRadius: radius.lg,
        backgroundColor: colors.warnWash,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Icon name="invoice" size={24} color={colors.warn} />
      <View style={{ flex: 1 }}>
        <Text variant="small" weight="700" tone="warn">
          {title}
        </Text>
        <Text variant="caption" tone="warn">
          {detail}
        </Text>
      </View>
      <Icon name="chevron" size={16} color={colors.warn} />
    </Pressable>
  )
}

/** The customer's own shortcuts as large cards. Scrolls sideways. */
export function FeatureRow({ items, onOpen }: { items: MenuItem[]; onOpen: Go }) {
  const { t } = useTranslation()
  const { colors, space, radius, category } = useTheme()
  if (items.length === 0) return null
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginTop: space.s2, flexGrow: 0 }}
      contentContainerStyle={{ gap: space.s2, paddingHorizontal: space.s3 }}
    >
      {items.map((item) => (
        <Pressable
          key={item.id}
          testID={`shortcut-${item.id}`}
          onPress={() => onOpen(item.to)}
          accessibilityRole="button"
          accessibilityLabel={t(`item.${item.id}`)}
          style={({ pressed }) => ({
            // Two and a half to a 360px screen: the cut card says "scroll me".
            width: 128,
            borderRadius: radius.lg,
            overflow: 'hidden',
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <LinearGradient
            colors={[colors.surface, category(item.category).well]}
            style={{
              flex: 1,
              minHeight: 150,
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: space.s2,
              padding: space.s3,
              borderRadius: radius.lg,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: colors.rule,
            }}
          >
            <Text variant="small" weight="700" center numberOfLines={2}>
              {t(`item.${item.id}`)}
            </Text>
            <ServiceArt id={item.id} size={84} />
          </LinearGradient>
        </Pressable>
      ))}
    </ScrollView>
  )
}
