import { useState } from 'react'
import { Share, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { api } from '../../api'
import type { Order, OrderState, PayChannel } from '../../api/types'
import { ActionError, OfflineBanner, useLang } from '../../components/controls'
import { Icon, type IconName } from '../../components/Icon'
import {
  Banner,
  Button,
  Card,
  DataRow,
  Field,
  ResourceView,
  Screen,
  Text,
} from '../../components/ui'
import { env } from '../../env'
import { formatDateTime, formatIdentifier, formatMoney } from '../../i18n/format'
import { useIsOnline } from '../../lib/net'
import { useAction, useLive } from '../../lib/useLive'
import { useNav, type RouteProps } from '../../shell/nav'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuth } from '../auth/AuthProvider'
import { OtpForm } from '../auth/OtpForm'
import { orderTitle } from '../offers/describe'
import { SavedMethods } from './PaymentScreens'
import { SampleGateway } from './SampleGateway'

/**
 * Hands the payment to the gateway and waits for its answer. This screen asks
 * for no card number and no wallet PIN, and must never start to (NFR-14): the
 * sample gateway below exists only with the mock.
 */
export function GatewayScreen({ route }: RouteProps<{ id: string }>) {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const online = useIsOnline()
  const { id } = route.params
  const order = useLive(`order:${id}`, () => api.getOrder(id))
  const action = useAction()
  const settle = (paid: boolean, via: PayChannel) =>
    void action.run(async () => {
      await api.settlePayment(id, paid, via)
      nav.replace('Result', { id })
    })
  return (
    <Screen>
      <OfflineBanner />
      <ResourceView state={order} emptyTitle={t('error.orderNotFound')} onRetry={order.reload}>
        {(o) => (
          <>
            <Card tone="brand">
              <Text variant="caption" tone="onBrand">
                {orderTitle(o, t, lang)}
              </Text>
              <Text variant="display" tone="onBrand">
                {formatMoney(o.digital, lang)}
              </Text>
            </Card>
            {env.useMockApi ? (
              <SavedMethods order={o} action={action} online={online} onSettle={settle} />
            ) : null}
            {env.useMockApi ? (
              <SampleGateway order={o} action={action} online={online} onSettle={settle} />
            ) : null}
          </>
        )}
      </ResourceView>
    </Screen>
  )
}

const LOOK: Record<OrderState, { icon: IconName; tone: 'ok' | 'warn' | 'danger' }> = {
  created: { icon: 'clock', tone: 'warn' },
  pending: { icon: 'clock', tone: 'warn' },
  // Never the success look: nothing has arrived yet (OFR-13).
  delivering: { icon: 'clock', tone: 'warn' },
  complete: { icon: 'check', tone: 'ok' },
  failed: { icon: 'close', tone: 'danger' },
  refunding: { icon: 'return', tone: 'warn' },
  refunded: { icon: 'return', tone: 'ok' },
}

export const stateTone = (state: OrderState) => LOOK[state].tone

export function ResultScreen({ route }: RouteProps<{ id: string }>) {
  const { t } = useTranslation()
  const { id } = route.params
  const order = useLive(`order:${id}`, () => api.getOrder(id))
  return (
    <Screen>
      <ResourceView state={order} emptyTitle={t('error.orderNotFound')} onRetry={order.reload}>
        {(o) => <Result order={o} />}
      </ResourceView>
    </Screen>
  )
}

function Result({ order: o }: { order: Order }) {
  const { t } = useTranslation()
  const lang = useLang()
  const { colors, space } = useTheme()
  const nav = useNav()
  const { who } = useAuth()
  const action = useAction()
  const favourites = useLive(`favourites:${who}`, () =>
    who === 'guest' ? Promise.resolve([]) : api.getFavourites(),
  )
  const { icon, tone } = LOOK[o.state]
  const wash = { ok: colors.okWash, warn: colors.warnWash, danger: colors.dangerWash }[tone]
  const title = orderTitle(o, t, lang)
  const saved = !!o.offer && !!favourites.data?.some((f) => f.id === o.offer!.id)

  const share = () =>
    void Share.share({
      message: [title, formatMoney(o.amount, lang), t(`state.${o.state}`), o.id].join('\n'),
    }).catch(() => undefined)
  const retry = () => {
    if (o.kind === 'pack') nav.replace('Checkout', { id: o.offer!.id })
    else nav.replace(o.kind === 'bill' ? 'PayBill' : 'Recharge')
  }

  return (
    <View style={{ gap: space.s4 }}>
      <View style={{ alignItems: 'center', gap: space.s2, paddingTop: space.s4 }}>
        <View
          style={{
            width: 80,
            height: 80,
            borderRadius: 40,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: wash,
          }}
        >
          <Icon name={icon} size={40} color={colors[tone]} />
        </View>
        <View accessibilityLiveRegion="polite" testID={`state-${o.state}`}>
          <Text variant="title" center>
            {t(`result.${o.state}`)}
          </Text>
        </View>
        <Text center tone="soft">
          {t(o.unconfirmed ? 'result.unconfirmed' : `result.${o.state}Body`)}
        </Text>
        {o.loanRepaid ? (
          <Text variant="small" center tone="muted">
            {t('result.loan', { amount: formatMoney(o.loanRepaid, lang) })}
          </Text>
        ) : null}
      </View>

      <Card>
        <Text weight="700">{title}</Text>
        <DataRow label={t('result.number')} value={o.target} identifier />
        <DataRow label={t('result.method')} value={t(`method.${o.method}`)} />
        {o.via ? <DataRow label={t('result.via')} value={t(`gateway.${o.via}`)} /> : null}
        {o.method === 'mixed' ? (
          <DataRow
            label={t('result.parts')}
            value={`${formatMoney(o.fromBalance, lang)} + ${formatMoney(o.digital, lang)}`}
          />
        ) : null}
        <DataRow label={t('result.time')} value={formatDateTime(o.createdAt, lang)} />
        <DataRow label={t('result.id')} value={o.id} identifier />
        <DataRow label={t('result.state')} value={t(`state.${o.state}`)} />
        {o.discount ? (
          <DataRow label={t('coupon.discount')} value={`− ${formatMoney(o.discount, lang)}`} />
        ) : null}
        <DataRow label={t('checkout.total')} value={formatMoney(o.amount, lang)} />
      </Card>

      <ActionError action={action} />
      {o.unconfirmed ? (
        <Button
          label={t('result.check')}
          icon="refresh"
          variant="secondary"
          busy={action.busy}
          onPress={() => void action.run(async () => void (await api.checkOrder(o.id)))}
        />
      ) : null}
      {who === 'guest' ? <Banner tone="brand" icon="help" text={t('result.keepId')} /> : null}
      {o.state === 'pending' ? (
        <Button label={t('recharge.next')} onPress={() => nav.replace('Gateway', { id: o.id })} />
      ) : null}
      {o.state === 'failed' ? <Button label={t('result.retry')} onPress={retry} /> : null}
      {o.kind === 'pack' && o.state === 'complete' ? (
        <Button
          label={t(saved ? 'result.saved' : 'result.save')}
          icon={saved ? 'check' : 'plus'}
          variant="secondary"
          onPress={() => void action.run(() => api.toggleFavourite(o.offer!))}
        />
      ) : null}
      <Button label={t('result.share')} variant="secondary" onPress={share} />
      <Button
        label={t('result.home')}
        variant={o.state === 'failed' ? 'ghost' : 'primary'}
        onPress={() => nav.popTo('Main', { screen: 'Home' })}
      />
    </View>
  )
}

/** A guest finds a payment again with its ID and a code (PAY-09). */
export function TrackScreen() {
  const { t } = useTranslation()
  const nav = useNav()
  const action = useAction()
  const [id, setId] = useState('')
  const [contact, setContact] = useState('')
  const [sent, setSent] = useState(false)
  const order = formatIdentifier(id).toUpperCase()
  const send = () =>
    void action.run(async () => {
      await api.findGuestOrder(order, contact)
      await api.requestOtp(contact, 'track')
      setSent(true)
    })
  return (
    <Screen>
      <Card>
        {sent ? (
          <OtpForm
            msisdn={formatIdentifier(contact)}
            purpose="track"
            submitLabel={t('track.open')}
            onCode={async (code) => {
              await api.openGuestOrder(order, contact, code)
              nav.replace('Result', { id: order })
            }}
          />
        ) : (
          <>
            <Text variant="small" tone="muted">
              {t('track.intro')}
            </Text>
            <ActionError action={action} />
            <Field
              label={t('result.id')}
              value={id}
              onChangeText={setId}
              autoCapitalize="characters"
              autoCorrect={false}
              placeholder="TT000000010"
            />
            <Field
              label={t('recharge.contact')}
              value={contact}
              onChangeText={setContact}
              identifier
              maxLength={11}
            />
            <Button
              label={t('login.sendCode')}
              onPress={send}
              busy={action.busy}
              disabled={!order || formatIdentifier(contact).length < 11}
            />
          </>
        )}
      </Card>
    </Screen>
  )
}
