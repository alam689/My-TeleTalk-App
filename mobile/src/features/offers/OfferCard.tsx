import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import type { Offer } from '../../api/types'
import { useLang } from '../../components/controls'
import { Pill, Text } from '../../components/ui'
import { formatMoney, toBengaliDigits } from '../../i18n/format'
import { useTheme } from '../../theme/ThemeProvider'
import { offerTitle, validity } from './describe'

/** Counts down to a time the server gave (OFR-06). */
function Countdown({ to }: { to: string }) {
  const { t } = useTranslation()
  const lang = useLang()
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const s = Math.max(0, Math.floor((Date.parse(to) - now) / 1000))
  const clock = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
  return (
    <Text variant="caption" tone="danger" weight="600">
      {t('offers.endsIn', { time: lang === 'bn' ? toBengaliDigits(clock) : clock })}
    </Text>
  )
}

export function OfferCard({ offer, onPress }: { offer: Offer; onPress: () => void }) {
  const { t } = useTranslation()
  const lang = useLang()
  const { colors, space, radius } = useTheme()
  const title = offerTitle(offer, t, lang)
  const price = formatMoney(offer.price, lang)
  const notes = [
    validity(offer.days, t, lang),
    offer.segment?.[lang],
    offer.cashback && t('offers.cashback', { amount: formatMoney(offer.cashback, lang) }),
    offer.custom && t('item.teleplan'),
  ].filter(Boolean)

  return (
    <Pressable
      testID={`offer-${offer.id}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[title, ...notes, price].join(', ')}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.s3,
        padding: space.s4,
        borderRadius: radius.lg,
        backgroundColor: pressed ? colors.surface2 : colors.surface,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.ruleSoft,
      })}
    >
      <View style={{ flex: 1, gap: 2 }}>
        {offer.badge ? (
          <Pill tone={offer.badge === 'limited' ? 'warn' : 'brand'} label={t(`badge.${offer.badge}`)} />
        ) : null}
        <Text weight="700">{title}</Text>
        <Text variant="caption" tone="muted">
          {notes.join(' · ')}
        </Text>
        {offer.endsAt ? <Countdown to={offer.endsAt} /> : null}
      </View>
      <Text variant="heading" weight="700" tone="brand">
        {price}
      </Text>
    </Pressable>
  )
}
