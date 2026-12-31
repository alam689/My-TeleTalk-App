import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { View } from 'react-native'
import { api } from '../../api'
import type { Account, Offer, Outcome, PayMethod } from '../../api/types'
import {
  ActionError,
  DemoBox,
  OfflineBanner,
  Option,
  Sheet,
  ToggleRow,
  useLang,
} from '../../components/controls'
import {
  Button,
  Card,
  DataRow,
  Field,
  Pill,
  ResourceView,
  Screen,
  SectionHead,
  Text,
} from '../../components/ui'
import { formatDate, formatIdentifier, formatMoney } from '../../i18n/format'
import { ApiError } from '../../lib/errors'
import { useIsOnline } from '../../lib/net'
import { useAction, useLive, useRequestKey } from '../../lib/useLive'
import { useNav, type RouteProps } from '../../shell/nav'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuth } from '../auth/AuthProvider'
import { offerTitle, validity } from '../offers/describe'

const DAY = 86_400_000

export function CheckoutScreen({ route }: RouteProps<{ id: string }>) {
  const { t } = useTranslation()
  const { who } = useAuth()
  const { id } = route.params
  const offer = useLive(`offer:${id}:${who}`, () => api.getOffer(id))
  const account = useLive(`account:${who}`, () =>
    who === 'guest' ? Promise.resolve(null) : api.getAccount(),
  )
  const waiting = who !== 'guest' && !account.data
  return (
    <Screen>
      <OfflineBanner />
      <ResourceView
        state={{ data: waiting ? null : offer.data, loading: offer.loading || account.loading, error: offer.error ?? account.error }}
        emptyTitle={t('offers.none')}
        onRetry={() => {
          offer.reload()
          account.reload()
        }}
      >
        {(o) => <Checkout key={who} offer={o} account={account.data} />}
      </ResourceView>
    </Screen>
  )
}

function Checkout({ offer, account }: { offer: Offer; account: Account | null }) {
  const { t } = useTranslation()
  const lang = useLang()
  const { space } = useTheme()
  const nav = useNav()
  const online = useIsOnline()
  const action = useAction()
  const coupons = useLive('coupons', () => (account ? api.getCoupons() : Promise.resolve([])))
  const coupon = coupons.data
    ?.filter((c) => !c.used && c.min <= offer.price && Date.parse(c.until) > Date.now())
    .sort((a, b) => b.off - a.off)[0]
  const [useCoupon, setUseCoupon] = useState(false)
  const off = useCoupon && coupon ? coupon.off : 0
  const price = offer.price - off
  const can = account?.available ?? 0
  const enough = can >= price
  const [target, setTarget] = useState(account?.msisdn ?? '')
  const [picked, setPicked] = useState<PayMethod | null>(null)
  const [autoRenew, setAutoRenew] = useState(false)
  const [demo, setDemo] = useState<Outcome>('ok')
  const [changing, setChanging] = useState(false)
  const [newPrice, setNewPrice] = useState<number | null>(null)
  const keyFor = useRequestKey()
  // The balance can fall while this screen is open; never keep a method it cannot meet.
  const method: PayMethod = picked === 'balance' && !enough ? 'digital' : (picked ?? (enough ? 'balance' : 'digital'))

  const pay = (amount: number) =>
    void action.run(async () => {
      try {
        const order = await api.createOrder(
          { kind: 'pack', target, amount, method, offer, autoRenew, demo, couponId: off ? coupon?.id : undefined },
          keyFor([target, amount, method, autoRenew, off].join()),
        )
        setNewPrice(null)
        nav.replace(order.digital > 0 ? 'Gateway' : 'Result', { id: order.id })
      } catch (err) {
        if (err instanceof ApiError && err.code === 'priceChanged') return setNewPrice(err.data.price!)
        setNewPrice(null)
        throw err
      }
    })

  return (
    <View style={{ gap: space.s4 }}>
      <Card>
        {offer.badge ? <Pill tone="brand" label={t(`badge.${offer.badge}`)} /> : null}
        <Text variant="title">{offerTitle(offer, t, lang)}</Text>
        <Text tone="muted">
          {[validity(offer.days, t, lang), offer.segment?.[lang], offer.custom && t('item.teleplan')]
            .filter(Boolean)
            .join(' · ')}
        </Text>
        {offer.cashback ? (
          <Text variant="small" tone="ok" weight="600">
            {t('checkout.cashback', {
              amount: formatMoney(offer.cashback, lang),
              date: formatDate(new Date(Date.now() + 3 * DAY), lang),
            })}
          </Text>
        ) : null}
        {offer.gb ? (
          <Text variant="caption" tone="muted">
            {t('checkout.carryOver')}
          </Text>
        ) : null}
      </Card>

      {account ? (
        <>
          <Card>
            <DataRow label={t('checkout.for')} value={target} identifier />
            <Button
              label={t('checkout.changeNumber')}
              variant="ghost"
              onPress={() => setChanging(true)}
            />
            {offer.badge === 'limited' ? null : (
              <ToggleRow
                title={t('checkout.renew')}
                note={
                  autoRenew
                    ? t('checkout.renewOn', {
                        amount: formatMoney(offer.price, lang),
                        date: formatDate(new Date(Date.now() + offer.days * DAY), lang),
                      })
                    : t('checkout.renewOff')
                }
                value={autoRenew}
                onChange={setAutoRenew}
              />
            )}
          </Card>

          <Card>
            <SectionHead title={t('checkout.method')} />
            <Option
              title={t('method.balance')}
              note={t(enough ? 'method.balanceHas' : 'method.balanceLow', {
                amount: formatMoney(can, lang),
              })}
              selected={method === 'balance'}
              disabled={!enough}
              onPress={() => setPicked('balance')}
            />
            <Option
              title={t('method.digital')}
              note={t('method.digitalNote')}
              selected={method === 'digital'}
              onPress={() => setPicked('digital')}
            />
            {!enough && can > 0 && account.type === 'prepaid' ? (
              <Option
                title={t('method.mixed')}
                note={t('method.mixedNote', {
                  a: formatMoney(can, lang),
                  b: formatMoney(price - can, lang),
                })}
                selected={method === 'mixed'}
                onPress={() => setPicked('mixed')}
              />
            ) : null}
          </Card>
        </>
      ) : null}

      <Card>
        <SectionHead title={t('checkout.invoice')} />
        {offer.tax !== undefined ? (
          <>
            <DataRow label={t('checkout.beforeTax')} value={formatMoney(offer.price - offer.tax, lang)} />
            <DataRow label={t('checkout.tax')} value={formatMoney(offer.tax, lang)} />
          </>
        ) : null}
        {account && coupon ? (
          <ToggleRow
            title={t('coupon.use', { code: coupon.code })}
            note={t('coupon.off', { amount: formatMoney(coupon.off, lang) })}
            value={useCoupon}
            onChange={setUseCoupon}
          />
        ) : null}
        {off ? <DataRow label={t('coupon.discount')} value={`− ${formatMoney(off, lang)}`} /> : null}
        <DataRow label={t('checkout.total')} value={formatMoney(price, lang)} />
        <ActionError action={action} />
        {account ? (
          <Button
            label={`${t('checkout.pay')} · ${formatMoney(price, lang)}`}
            onPress={() => pay(price)}
            busy={action.busy}
            disabled={!online}
          />
        ) : (
          <Button label={t('checkout.signIn')} onPress={() => nav.navigate('Login')} />
        )}
      </Card>

      {account ? (
        <DemoBox
          title={t('demo.outcome')}
          selected={demo}
          onPick={setDemo}
          options={[
            { value: 'ok', label: t('demo.ok'), outcome: 'ok' },
            { value: 'declined', label: t('demo.declined'), outcome: 'fail' },
            { value: 'unknown', label: t('demo.unknown'), outcome: 'later' },
            { value: 'undelivered', label: t('demo.undelivered'), outcome: 'fail' },
            { value: 'priceChanged', label: t('demo.priceChanged'), outcome: 'later' },
          ]}
        />
      ) : null}

      <NumberSheet
        offerId={offer.id}
        visible={changing}
        onClose={() => setChanging(false)}
        onPick={setTarget}
      />
      <Sheet
        visible={newPrice !== null}
        title={t('checkout.priceTitle')}
        onClose={() => setNewPrice(null)}
      >
        <Text>{t('checkout.priceBody')}</Text>
        <DataRow label={t('checkout.oldPrice')} value={formatMoney(price, lang)} />
        <DataRow label={t('checkout.newPrice')} value={formatMoney(newPrice ?? 0, lang)} />
        <Button
          label={t('checkout.payNew')}
          busy={action.busy}
          onPress={() => newPrice !== null && pay(newPrice)}
        />
        <Button label={t('common.cancel')} variant="ghost" onPress={() => setNewPrice(null)} />
      </Sheet>
    </View>
  )
}

function NumberSheet({
  offerId,
  visible,
  onClose,
  onPick,
}: {
  offerId: string
  visible: boolean
  onClose: () => void
  onPick: (msisdn: string) => void
}) {
  const { t } = useTranslation()
  const action = useAction()
  const [value, setValue] = useState('')
  const use = () =>
    void action.run(async () => {
      await api.checkTarget(offerId, value)
      onPick(formatIdentifier(value))
      setValue('')
      onClose()
    })
  return (
    <Sheet visible={visible} title={t('checkout.numberTitle')} onClose={onClose}>
      <ActionError action={action} />
      <Field
        label={t('common.teletalkNumber')}
        help={t('checkout.numberHelp')}
        value={value}
        onChangeText={setValue}
        placeholder="015XXXXXXXX"
        identifier
        maxLength={11}
        onSubmitEditing={use}
      />
      <Button
        label={t('checkout.useNumber')}
        onPress={use}
        busy={action.busy}
        disabled={formatIdentifier(value).length < 11}
      />
      <Button label={t('common.cancel')} variant="ghost" onPress={onClose} />
    </Sheet>
  )
}
