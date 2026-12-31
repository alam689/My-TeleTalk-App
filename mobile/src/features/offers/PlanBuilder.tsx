import { useEffect, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { api } from '../../api'
import type { Offer, Plan } from '../../api/types'
import { Chips, useLang } from '../../components/controls'
import { Banner, Button, Card, Pill, ResourceView, Screen, Text } from '../../components/ui'
import { formatMoney, formatQuantity } from '../../i18n/format'
import { errorKey } from '../../lib/errors'
import { useIsOnline } from '../../lib/net'
import { useLive } from '../../lib/useLive'
import { useNav } from '../../shell/nav'
import { useTheme } from '../../theme/ThemeProvider'
import { offerTitle, validity } from './describe'

/** The server's price for a plan. Null while it is being asked for. */
export function useQuote(plan: Plan): { offer: Offer | null; error: string | null } {
  const [state, setState] = useState<{ key: string; offer: Offer | null; error: string | null }>({
    key: '',
    offer: null,
    error: null,
  })
  const key = `${plan.days}-${plan.gb}-${plan.min}-${plan.sms}`
  useEffect(() => {
    let live = true
    api
      .quote(plan)
      .then((offer) => live && setState({ key, offer, error: null }))
      .catch((err: unknown) => live && setState({ key, offer: null, error: errorKey(err) }))
    return () => {
      live = false
    }
    // `key` is the plan's own identity.
  }, [key])
  // A price for the previous choice must never sit beside the new one.
  return state.key === key ? state : { offer: null, error: null }
}

export function BuyQuote({ plan }: { plan: Plan }) {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const online = useIsOnline()
  const { offer, error } = useQuote(plan)
  return (
    <>
      {error && error !== 'error.planEmpty' ? <Banner tone="danger" icon="alert" text={t(error)} /> : null}
      <Button
        label={
          offer
            ? `${t('common.continue')} · ${formatMoney(offer.price, lang)}`
            : error
              ? t('plan.choose')
              : t('plan.pricing')
        }
        disabled={!offer || !online}
        onPress={() => offer && nav.navigate('Checkout', { id: offer.id })}
      />
    </>
  )
}

export function PlanBuilderScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const { space, radius, colors } = useTheme()
  const options = useLive('plan-options', () => api.getPlanOptions())
  const [plan, setPlan] = useState<Plan>({ days: 7, gb: 5, min: 50, sms: 0 })
  const [why, setWhy] = useState<string | null>(null)
  const n = (value: number) => formatQuantity(value, lang)

  return (
    <Screen>
      <ResourceView state={options} emptyTitle={t('offers.none')} onRetry={options.reload}>
        {({ days, gb, min, sms, maxGb, presets }) => {
          const limit = maxGb[plan.days] ?? 0
          const reason = (d: number) => t('plan.limit', { days: validity(d, t, lang), n: n(maxGb[d] ?? 0) })
          const choose = (part: 'gb' | 'min' | 'sms', label: string, values: number[], key: string) => (
            <Card>
              <Text weight="700">{label}</Text>
              <Chips
                scroll
                value={plan[part]}
                items={values.map((v) => ({
                  id: v,
                  label: v ? t(key, { n: n(v) }) : t('plan.none'),
                  blocked: part === 'gb' && v > limit,
                }))}
                onChange={(v) => {
                  if (part === 'gb' && v > limit) return setWhy(reason(plan.days))
                  setWhy(null)
                  setPlan({ ...plan, [part]: v })
                }}
              />
              {part === 'gb' && why ? <Banner tone="warn" icon="help" text={why} /> : null}
            </Card>
          )
          return (
            <View style={{ gap: space.s4 }}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ flexGrow: 0, marginHorizontal: -space.s4 }}
                contentContainerStyle={{ gap: space.s2, paddingHorizontal: space.s4 }}
              >
                {presets.map((p) => (
                  <Pressable
                    key={p.id}
                    accessibilityRole="button"
                    onPress={() => {
                      setWhy(null)
                      setPlan(p.plan)
                    }}
                    style={{
                      width: 220,
                      gap: space.s1,
                      padding: space.s4,
                      borderRadius: radius.lg,
                      borderWidth: 1,
                      borderColor: colors.rule,
                      backgroundColor: colors.surface,
                    }}
                  >
                    <Pill tone="brand" label={t(`plan.${p.id}`)} />
                    <Text variant="small" weight="700">
                      {offerTitle(p.plan, t, lang)}
                    </Text>
                    <Text variant="caption" tone="muted">
                      {validity(p.plan.days, t, lang)}
                    </Text>
                    <Text weight="700" tone="brand">
                      {formatMoney(p.price, lang)}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Card>
                <Text weight="700">{t('plan.days')}</Text>
                <Chips
                  scroll
                  value={plan.days}
                  items={days.map((d) => ({ id: d, label: validity(d, t, lang) }))}
                  onChange={(d) => {
                    const most = maxGb[d] ?? 0
                    setWhy(plan.gb > most ? reason(d) : null)
                    setPlan({ ...plan, days: d, gb: Math.min(plan.gb, most) })
                  }}
                />
              </Card>
              {choose('gb', t('kind.data'), gb, 'pack.gb')}
              {choose('min', t('kind.voice'), min, 'pack.min')}
              {choose('sms', t('kind.sms'), sms, 'pack.sms')}
              <BuyQuote plan={plan} />
            </View>
          )
        }}
      </ResourceView>
    </Screen>
  )
}
