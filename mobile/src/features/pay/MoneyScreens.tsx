import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../../api'
import { BILL_MIN, isMobile, LOAN, RECHARGE, taka, TRANSFER } from '../../api/rules'
import type { Account, Offer, Outcome } from '../../api/types'
import { ActionError, Chips, DemoBox, OfflineBanner, useLang } from '../../components/controls'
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
import { formatDate, formatIdentifier, formatMoney, formatQuantity } from '../../i18n/format'
import { useIsOnline } from '../../lib/net'
import { useAction, useLive, useRequestKey } from '../../lib/useLive'
import { useNav } from '../../shell/nav'
import { useApproval } from '../auth/Approval'
import { useAuth } from '../auth/AuthProvider'
import { offerTitle, validity } from '../offers/describe'

const useAccount = () => useLive('account', () => api.getAccount())

function OutcomeDemo({ value, onPick }: { value: Outcome; onPick: (o: Outcome) => void }) {
  const { t } = useTranslation()
  return (
    <DemoBox
      title={t('demo.outcome')}
      selected={value}
      onPick={onPick}
      options={[
        { value: 'ok', label: t('demo.ok'), outcome: 'ok' },
        { value: 'declined', label: t('demo.declined'), outcome: 'fail' },
        { value: 'unknown', label: t('demo.unknown'), outcome: 'later' },
        { value: 'undelivered', label: t('demo.undelivered'), outcome: 'fail' },
      ]}
    />
  )
}

const AMOUNTS = [20, 50, 100, 149, 200, 500]

export function RechargeScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const online = useIsOnline()
  const { session } = useAuth()
  const action = useAction()
  const keyFor = useRequestKey()
  const [number, setNumber] = useState(session?.msisdn ?? '')
  const [contact, setContact] = useState('')
  const [amount, setAmount] = useState('')
  const [demo, setDemo] = useState<Outcome>('ok')
  const [match, setMatch] = useState<Offer | null>(null)
  const value = taka(amount)
  const inRange = value >= RECHARGE.min && value <= RECHARGE.max

  useEffect(() => {
    let live = true
    // Only a hint, so a failure hides it and never blocks the recharge.
    api
      .offerForAmount(value)
      .catch(() => null)
      .then((o) => live && setMatch(o))
    return () => {
      live = false
    }
  }, [value])

  const pay = () =>
    void action.run(async () => {
      const order = await api.createOrder(
        {
          kind: 'recharge',
          target: number,
          amount: value,
          method: 'digital',
          contact: session ? undefined : formatIdentifier(contact),
          demo,
        },
        keyFor([number, value, contact].join()),
      )
      nav.replace('Gateway', { id: order.id })
    })

  return (
    <Screen>
      <OfflineBanner />
      <Card>
        <Field
          label={t('recharge.number')}
          value={number}
          onChangeText={setNumber}
          placeholder="015XXXXXXXX"
          identifier
          maxLength={11}
        />
        {session ? null : (
          <Field
            label={t('recharge.contact')}
            help={t('recharge.contactHelp')}
            value={contact}
            onChangeText={setContact}
            identifier
            maxLength={11}
          />
        )}
        <Field
          label={t('recharge.amount')}
          help={t('recharge.range', {
            min: formatMoney(RECHARGE.min, lang),
            max: formatMoney(RECHARGE.max, lang),
          })}
          error={amount && !inRange ? t('error.rechargeAmount') : undefined}
          value={amount}
          onChangeText={setAmount}
          identifier
          maxLength={4}
        />
        <Chips
          value={value}
          items={AMOUNTS.map((n) => ({ id: n, label: `৳ ${formatQuantity(n, lang)}` }))}
          onChange={(n) => setAmount(String(n))}
        />
        {match ? (
          <Banner
            tone="brand"
            icon="gift"
            text={t('recharge.match', {
              amount: formatMoney(match.price, lang),
              pack: `${offerTitle(match, t, lang)}, ${validity(match.days, t, lang)}`,
            })}
          />
        ) : null}
        <ActionError action={action} />
        <Button
          label={t('recharge.next')}
          icon="bolt"
          onPress={pay}
          busy={action.busy}
          disabled={!online || !inRange || !isMobile(number) || (!session && !isMobile(contact))}
        />
      </Card>
      <OutcomeDemo value={demo} onPick={setDemo} />
    </Screen>
  )
}

export function PayBillScreen() {
  const { t } = useTranslation()
  const account = useAccount()
  return (
    <Screen>
      <OfflineBanner />
      <ResourceView state={account} emptyTitle={t('error.unknown')} onRetry={account.reload}>
        {(a) => <PayBill account={a} />}
      </ResourceView>
    </Screen>
  )
}

function PayBill({ account: { msisdn, due } }: { account: Account }) {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const online = useIsOnline()
  const action = useAction()
  const keyFor = useRequestKey()
  const owed = due?.amount ?? 0
  const half = Math.round(owed / 2)
  const [amount, setAmount] = useState(owed ? String(owed) : '')
  const [demo, setDemo] = useState<Outcome>('ok')
  const value = taka(amount)
  return (
    <>
      <Card tone="brand">
        <Text variant="caption" tone="onBrand">
          {t('bill.due')}
        </Text>
        <Text variant="display" tone="onBrand">
          {formatMoney(owed, lang)}
        </Text>
        <Text variant="small" tone="onBrand">
          {owed && due ? t('bill.dueBy', { date: formatDate(due.by, lang) }) : t('bill.nothing')}
        </Text>
      </Card>
      <Card>
        {owed ? (
          <Chips
            value={value}
            items={[
              { id: owed, label: t('bill.full') },
              { id: half, label: t('bill.half') },
            ]}
            onChange={(n) => setAmount(String(n))}
          />
        ) : null}
        <Field
          label={t('bill.amount')}
          help={t('bill.advance')}
          error={amount && !(value >= BILL_MIN) ? t('error.billAmount') : undefined}
          value={amount}
          onChangeText={setAmount}
          identifier
          maxLength={5}
        />
        <ActionError action={action} />
        <Button
          label={t('recharge.next')}
          busy={action.busy}
          disabled={!online || !(value >= BILL_MIN)}
          onPress={() =>
            void action.run(async () => {
              const order = await api.createOrder(
                { kind: 'bill', target: msisdn, amount: value, method: 'digital', demo },
                keyFor(String(value)),
              )
              nav.replace('Gateway', { id: order.id })
            })
          }
        />
      </Card>
      <OutcomeDemo value={demo} onPick={setDemo} />
    </>
  )
}

export function TransferScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const online = useIsOnline()
  const approve = useApproval()
  const account = useAccount()
  const action = useAction()
  const keyFor = useRequestKey()
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const [sent, setSent] = useState(false)
  const value = taka(amount)
  const inRange = value >= TRANSFER.min && value <= TRANSFER.max

  const send = () =>
    void action.run(async () => {
      if (!(await approve())) return
      await api.transfer(to, value, keyFor([to, value].join()))
      setSent(true)
    })

  if (sent)
    return (
      <Screen>
        <Banner tone="ok" icon="check" text={t('transfer.done')} />
        <Card>
          <DataRow label={t('transfer.to')} value={formatIdentifier(to)} identifier />
          <DataRow label={t('transfer.amount')} value={formatMoney(value, lang)} />
          <DataRow label={t('transfer.fee')} value={formatMoney(TRANSFER.fee, lang)} />
          <DataRow
            label={t('balance.main')}
            value={account.data ? formatMoney(account.data.available, lang) : '—'}
          />
        </Card>
        <Button label={t('common.done')} onPress={nav.goBack} />
      </Screen>
    )
  return (
    <Screen>
      <OfflineBanner />
      <Card>
        <DataRow
          label={t('balance.main')}
          value={account.data ? formatMoney(account.data.available, lang) : '—'}
        />
        <DataRow label={t('transfer.fee')} value={formatMoney(TRANSFER.fee, lang)} />
        <DataRow
          label={t('transfer.limit')}
          value={`${formatMoney(TRANSFER.min, lang)} – ${formatMoney(TRANSFER.max, lang)}`}
        />
        <Text variant="caption" tone="muted">
          {t('common.sampleTerms')}
        </Text>
      </Card>
      <Card>
        <Field
          label={t('transfer.to')}
          value={to}
          onChangeText={setTo}
          placeholder="015XXXXXXXX"
          identifier
          maxLength={11}
        />
        <Field
          label={t('transfer.amount')}
          error={amount && !inRange ? t('error.transferAmount') : undefined}
          value={amount}
          onChangeText={setAmount}
          identifier
          maxLength={3}
        />
        <ActionError action={action} />
        <Button
          label={t('transfer.send')}
          icon="lock"
          onPress={send}
          busy={action.busy}
          disabled={!online || !inRange || !isMobile(to)}
        />
      </Card>
    </Screen>
  )
}

export function LoanScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const online = useIsOnline()
  const account = useAccount()
  const action = useAction()
  const keyFor = useRequestKey()
  const [taken, setTaken] = useState(false)
  const total = formatMoney(LOAN.amount + LOAN.fee, lang)
  return (
    <Screen>
      <OfflineBanner />
      <ResourceView state={account} emptyTitle={t('error.unknown')} onRetry={account.reload}>
        {(a) =>
          a.loan > 0 ? (
            <>
              <Banner
                tone={taken ? 'ok' : 'warn'}
                icon={taken ? 'check' : 'clock'}
                text={t(taken ? 'loan.taken' : 'loan.open', { amount: formatMoney(a.loan, lang) })}
              />
              <Button label={t('item.recharge')} icon="bolt" onPress={() => nav.replace('Recharge')} />
              <Button label={t('common.done')} variant="secondary" onPress={nav.goBack} />
            </>
          ) : (
            <Card>
              <Text variant="caption" tone="muted">
                {t('loan.get')}
              </Text>
              <Text variant="display" tone="brand">
                {formatMoney(LOAN.amount, lang)}
              </Text>
              <DataRow label={t('transfer.fee')} value={formatMoney(LOAN.fee, lang)} />
              <DataRow label={t('loan.repay')} value={total} />
              <Banner tone="warn" icon="help" text={t('loan.rule', { amount: total })} />
              <Text variant="caption" tone="muted">
                {t('common.sampleTerms')}
              </Text>
              <ActionError action={action} />
              <Button
                label={t('loan.take', { amount: formatMoney(LOAN.amount, lang) })}
                busy={action.busy}
                disabled={!online}
                onPress={() =>
                  void action.run(async () => {
                    await api.takeLoan(keyFor('loan'))
                    setTaken(true)
                  })
                }
              />
            </Card>
          )
        }
      </ResourceView>
    </Screen>
  )
}
