import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../../api'
import type { AutoPay, AutoPayWhen, SavedMethod } from '../../api/member'
import { taka } from '../../api/rules'
import type { Order, PayChannel } from '../../api/types'
import {
  ActionError,
  Chips,
  OfflineBanner,
  Option,
  Sheet,
  ToggleRow,
  useLang,
} from '../../components/controls'
import {
  Banner,
  Button,
  Card,
  Field,
  ListRow,
  ResourceView,
  Screen,
  SectionHead,
  Text,
} from '../../components/ui'
import { formatDateTime, formatDate, formatMoney, formatQuantity } from '../../i18n/format'
import { useAction, useLive, type Action } from '../../lib/useLive'
import { useNav } from '../../shell/nav'
import { useApproval } from '../auth/Approval'
import { useAuth } from '../auth/AuthProvider'
import { orderTitle } from '../offers/describe'
import { stateTone } from './OrderScreens'

/** Every payment in one place: what is owed, the bills, and what was paid. */
export function BillingScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const { who } = useAuth()
  const account = useLive('account', () => api.getAccount())
  const orders = useLive('orders', () => api.getOrders())
  const due = account.data?.due
  const paid = (orders.data ?? []).filter((o) => o.kind !== 'pack')
  return (
    <Screen>
      <OfflineBanner />
      {who === 'postpaid' ? (
        <>
          <Card tone="brand">
            <Text variant="caption" tone="onBrand">
              {t('bill.due')}
            </Text>
            <Text variant="display" tone="onBrand">
              {due ? formatMoney(due.amount, lang) : '—'}
            </Text>
            {due?.amount ? (
              <Text variant="small" tone="onBrand">
                {t('bill.dueBy', { date: formatDate(due.by, lang) })}
              </Text>
            ) : null}
          </Card>
          <Button label={t('item.payBill')} icon="bolt" onPress={() => nav.navigate('PayBill')} />
          <ListRow icon="invoice" title={t('item.bills')} onPress={() => nav.navigate('Bills')} />
        </>
      ) : who === 'prepaid' ? (
        <Button label={t('item.recharge')} icon="bolt" onPress={() => nav.navigate('Recharge')} />
      ) : (
        <Banner tone="brand" icon="help" text={t('billing.company')} />
      )}
      <SectionHead title={t('billing.payments')} />
      <ResourceView
        state={{ ...orders, isEmpty: !paid.length }}
        emptyIcon="invoice"
        emptyTitle={t('billing.none')}
        onRetry={orders.reload}
      >
        {() =>
          paid.map((o) => (
            <ListRow
              key={o.id}
              title={orderTitle(o, t, lang)}
              subtitle={`${formatDateTime(o.createdAt, lang)} · ${t(`state.${o.state}`)}`}
              right={formatMoney(o.amount, lang)}
              rightTone={stateTone(o.state)}
              onPress={() => nav.navigate('Result', { id: o.id })}
            />
          ))
        }
      </ResourceView>
      <ListRow icon="list" title={t('item.purchases')} onPress={() => nav.navigate('Purchases')} />
    </Screen>
  )
}

const CHANNELS: PayChannel[] = ['bkash', 'nagad', 'card', 'bank']

export function MethodsScreen() {
  const { t } = useTranslation()
  const methods = useLive('methods', () => api.getSavedMethods())
  const autoPay = useLive('autopay', () => api.getAutoPay())
  const action = useAction()
  const [adding, setAdding] = useState(false)
  const [via, setVia] = useState<PayChannel>('nagad')
  const [agreed, setAgreed] = useState(false)
  const [removing, setRemoving] = useState<SavedMethod | null>(null)
  const close = () => {
    setAdding(false)
    setRemoving(null)
    setAgreed(false)
    action.setError(null)
  }
  return (
    <Screen>
      <OfflineBanner />
      <ResourceView
        state={{ ...methods, isEmpty: !methods.data?.length }}
        emptyIcon="card"
        emptyTitle={t('methods.none')}
        emptyBody={t('methods.noneBody')}
        onRetry={methods.reload}
      >
        {(list) =>
          list.map((m) => (
            <Card key={m.id}>
              <Text weight="700">{t(`gateway.${m.via}`)}</Text>
              <Text variant="small" identifier tone="muted">
                {m.label}
              </Text>
              <Button label={t('methods.remove')} variant="secondary" onPress={() => setRemoving(m)} />
            </Card>
          ))
        }
      </ResourceView>
      <Button label={t('methods.add')} icon="plus" onPress={() => setAdding(true)} />
      <Text variant="caption" tone="muted">
        {t('methods.safe')}
      </Text>
      <Sheet visible={adding} title={t('methods.add')} onClose={close}>
        {CHANNELS.map((id) => (
          <Option key={id} title={t(`gateway.${id}`)} selected={via === id} onPress={() => setVia(id)} />
        ))}
        <Banner tone="warn" icon="shield" text={t('methods.gateway')} />
        <ToggleRow title={t('methods.agree')} value={agreed} onChange={setAgreed} />
        <ActionError action={action} />
        <Button
          label={t('common.save')}
          busy={action.busy}
          disabled={!agreed}
          onPress={() =>
            void action.run(async () => {
              await api.saveMethod(via)
              close()
            })
          }
        />
        <Button label={t('common.cancel')} variant="ghost" onPress={close} />
      </Sheet>
      <Sheet visible={!!removing} title={t('methods.removeTitle')} onClose={close}>
        <Text>
          {t(autoPay.data?.on && autoPay.data.methodId === removing?.id ? 'methods.removeAuto' : 'methods.removeBody')}
        </Text>
        <ActionError action={action} />
        <Button
          label={t('methods.remove')}
          variant="danger"
          busy={action.busy}
          onPress={() =>
            void action.run(async () => {
              if (removing) await api.removeMethod(removing.id)
              close()
            })
          }
        />
        <Button label={t('common.cancel')} variant="ghost" onPress={close} />
      </Sheet>
    </Screen>
  )
}

/** Pay with a method saved earlier: the gateway's token and the PIN, nothing typed. */
export function SavedMethods({
  order,
  action,
  online,
  onSettle,
}: {
  order: Order
  action: Action
  online: boolean
  onSettle: (paid: boolean, via: PayChannel) => void
}) {
  const { t } = useTranslation()
  const { who } = useAuth()
  const approve = useApproval()
  const methods = useLive(`methods:${who}`, () =>
    who === 'guest' ? Promise.resolve([]) : api.getSavedMethods(),
  )
  if (!methods.data?.length || order.state !== 'pending') return null
  return (
    <Card>
      <Text weight="700">{t('methods.paySaved')}</Text>
      {methods.data.map((m) => (
        <Button
          key={m.id}
          label={`${t(`gateway.${m.via}`)} ${m.label}`}
          icon="lock"
          variant="secondary"
          disabled={!online || action.busy}
          onPress={() => void approve().then((ok) => ok && onSettle(true, m.via))}
        />
      ))}
    </Card>
  )
}

export function AutoPayScreen() {
  const { t } = useTranslation()
  const auto = useLive('autopay', () => api.getAutoPay())
  const methods = useLive('methods', () => api.getSavedMethods())
  const state = { ...auto, data: auto.data && methods.data ? { auto: auto.data, methods: methods.data } : null }
  return (
    <Screen>
      <OfflineBanner />
      <ResourceView state={state} emptyTitle={t('error.unknown')} onRetry={auto.reload}>
        {(d) => <AutoPayForm key={`${d.auto.on}-${d.auto.methodId}`} saved={d.auto} methods={d.methods} />}
      </ResourceView>
    </Screen>
  )
}

function AutoPayForm({ saved, methods }: { saved: AutoPay; methods: SavedMethod[] }) {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const { who } = useAuth()
  const approve = useApproval()
  const action = useAction()
  const [when, setWhen] = useState<AutoPayWhen>(saved.when)
  const [day, setDay] = useState(saved.day)
  const [amount, setAmount] = useState(String(saved.amount))
  const [max, setMax] = useState(String(saved.max))
  const [methodId, setMethodId] = useState(saved.methodId ?? methods[0]?.id ?? null)
  const choices: AutoPayWhen[] = who === 'prepaid' ? ['low', 'date'] : ['bill', 'date']
  const start = () =>
    void action.run(async () => {
      if (!(await approve())) return
      await api.setAutoPay({ on: true, when, day, amount: taka(amount), max: taka(max), methodId })
    })
  // No PIN to stop a charge, and nothing half-typed in the form is kept.
  const stop = () => void action.run(() => api.setAutoPay({ ...saved, on: false }))
  return (
    <>
      <Banner
        tone={saved.on ? 'ok' : 'brand'}
        icon={saved.on ? 'check' : 'help'}
        text={t(saved.on ? 'auto.on' : 'auto.off', { max: formatMoney(saved.max, lang) })}
      />
      {who === 'corporate' ? (
        <Text tone="muted">{t('billing.company')}</Text>
      ) : (
        <Card>
          <Text weight="700">{t('auto.when')}</Text>
          {choices.map((id) => (
            <Option
              key={id}
              title={t(`auto.${id}`)}
              note={t(`auto.${id}Note`)}
              selected={when === id}
              onPress={() => setWhen(id)}
            />
          ))}
          {when === 'date' ? (
            <>
              <Text variant="small" weight="600" tone="soft">
                {t('auto.day')}
              </Text>
              <Chips
                scroll
                value={day}
                onChange={setDay}
                items={[1, 5, 10, 15, 20, 25, 28].map((d) => ({ id: d, label: formatQuantity(d, lang) }))}
              />
            </>
          ) : null}
          {when === 'bill' ? null : (
            <Field label={t('recharge.amount')} value={amount} onChangeText={setAmount} identifier maxLength={4} />
          )}
          <Field
            label={t('auto.max')}
            help={t('auto.maxHelp')}
            value={max}
            onChangeText={setMax}
            identifier
            maxLength={5}
          />
          <Text weight="700">{t('auto.from')}</Text>
          {methods.map((m) => (
            <Option
              key={m.id}
              title={t(`gateway.${m.via}`)}
              note={m.label}
              selected={methodId === m.id}
              onPress={() => setMethodId(m.id)}
            />
          ))}
          {methods.length ? null : (
            <Button label={t('methods.add')} icon="plus" variant="secondary" onPress={() => nav.navigate('Methods')} />
          )}
          <Text variant="caption" tone="muted">
            {t('auto.remind')}
          </Text>
          <ActionError action={action} />
          <Button
            label={t(saved.on ? 'common.save' : 'auto.start')}
            icon="lock"
            busy={action.busy}
            disabled={!methods.length}
            onPress={start}
          />
          {saved.on ? (
            <Button label={t('auto.stop')} variant="danger" disabled={action.busy} onPress={stop} />
          ) : null}
        </Card>
      )}
    </>
  )
}

