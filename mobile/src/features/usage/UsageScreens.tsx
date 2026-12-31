import { useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { api } from '../../api'
import type { Account, PackageId, PackKind, UsageKind } from '../../api/types'
import { ActionError, Bar, Chips, OfflineBanner, Sheet, useLang } from '../../components/controls'
import type { IconName } from '../../components/Icon'
import {
  Banner,
  Button,
  Card,
  DataRow,
  EmptyState,
  Field,
  ListRow,
  Pill,
  ResourceView,
  Screen,
  SectionHead,
  Text,
} from '../../components/ui'
import {
  formatDate,
  formatDateTime,
  formatMoney,
  formatQuantity,
  toLatinDigits,
  type Lang,
} from '../../i18n/format'
import { useAction, useLive } from '../../lib/useLive'
import { useNav, type RouteProps } from '../../shell/nav'
import { useTheme } from '../../theme/ThemeProvider'
import { useApproval } from '../auth/Approval'
import { RewardsBody, SubscriptionsBody } from '../account/MemberScreens'
import { useAuth } from '../auth/AuthProvider'
import { orderTitle } from '../offers/describe'
import { leftOf } from '../home/HomeCards'
import { stateTone } from '../pay/OrderScreens'

const DAY = 86_400_000
type Tab = 'main' | PackKind | 'points' | 'subs'

export function BalanceScreen({ route }: { route?: { params?: { id?: Tab } } }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<Tab>(route?.params?.id ?? 'main')
  const account = useLive('account', () => api.getAccount())
  return (
    <Screen>
      <OfflineBanner />
      <Chips
        scroll
        value={tab}
        onChange={setTab}
        items={(['main', 'data', 'voice', 'sms', 'points', 'subs'] as const).map((id) => ({
          id,
          label: t(id === 'main' ? 'balance.tab' : id === 'points' ? 'account.points' : id === 'subs' ? 'usage.subs' : `kind.${id}`),
        }))}
      />
      <ResourceView state={account} emptyTitle={t('error.unknown')} onRetry={account.reload}>
        {(a) =>
          tab === 'main' ? (
            <MainAccount account={a} />
          ) : tab === 'points' ? (
            <RewardsBody />
          ) : tab === 'subs' ? (
            <SubscriptionsBody kind="service" />
          ) : (
            <Packs account={a} kind={tab} />
          )
        }
      </ResourceView>
    </Screen>
  )
}

function MainAccount({ account: a }: { account: Account }) {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const packages = useLive('packages', () => api.getPackages())
  const mine = packages.data?.find((p) => p.id === a.packageId)
  return (
    <>
      <Card>
        <Text variant="caption" tone="muted">
          {t(a.credit ? 'balance.available' : 'balance.main')}
        </Text>
        <Text variant="display" tone="brand">
          {formatMoney(a.available, lang)}
        </Text>
        {a.credit ? (
          <>
            <Bar value={a.credit.used / a.credit.limit} />
            <DataRow label={t('balance.used')} value={formatMoney(a.credit.used, lang)} />
            <DataRow label={t('balance.limit')} value={formatMoney(a.credit.limit, lang)} />
          </>
        ) : a.expires ? (
          <DataRow label={t('balance.until')} value={formatDate(a.expires, lang)} />
        ) : null}
        {a.loan ? <Banner tone="warn" icon="clock" text={t('loan.open', { amount: formatMoney(a.loan, lang) })} /> : null}
      </Card>
      <Card>
        <SectionHead title={t('balance.package')} />
        {mine ? (
          <>
            <DataRow label={t('balance.name')} value={mine.name[lang]} />
            <DataRow label={t('balance.callRate')} value={t('balance.perMinute', { amount: formatMoney(mine.callRate, lang) })} />
            <DataRow label={t('balance.dataRate')} value={t('balance.perMb', { amount: formatMoney(mine.dataRate, lang) })} />
          </>
        ) : null}
        {a.type === 'prepaid' ? (
          <Button label={t('balance.change')} variant="secondary" onPress={() => nav.navigate('Packages')} />
        ) : a.type === 'corporate' ? (
          <Text variant="caption" tone="muted">
            {t('balance.company')}
          </Text>
        ) : null}
      </Card>
    </>
  )
}

const CATEGORY = { data: 'internet', voice: 'minutes', sms: 'bundles' } as const

function Packs({ account, kind }: { account: Account; kind: PackKind }) {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const unit = (n: number) => t(`unit.${kind}`, { n: formatQuantity(n, lang) })
  const list = account.packs.filter((p) => p.kind === kind)
  return (
    <>
      <Card tone="brand">
        <Text variant="caption" tone="onBrand">
          {t('balance.left')}
        </Text>
        <Text variant="display" tone="onBrand">
          {unit(leftOf(account, kind))}
        </Text>
      </Card>
      {list.length ? (
        list.map((p) => (
          <Card key={p.id}>
            <Text weight="700">{t('balance.leftOf', { a: unit(p.left), b: unit(p.total) })}</Text>
            <Bar value={p.left / p.total} />
            <Text variant="caption" tone="muted">
              {t('balance.packUntil', { date: formatDateTime(p.until, lang) })}
            </Text>
            {p.note ? <Pill tone="muted" label={p.note[lang]} /> : null}
          </Card>
        ))
      ) : (
        <EmptyState icon="box" title={t('balance.noPacks')} />
      )}
      <Button
        label={t('balance.buy')}
        onPress={() => nav.navigate('Main', { screen: 'Offers', params: { id: account.type === 'corporate' ? 'internet' : CATEGORY[kind] } })}
      />
    </>
  )
}

export function PackagesScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const account = useLive('account', () => api.getAccount())
  const packages = useLive('packages', () => api.getPackages())
  const action = useAction()
  const [pick, setPick] = useState<PackageId | null>(null)
  const chosen = packages.data?.find((p) => p.id === pick)
  return (
    <Screen>
      <Text variant="small" tone="muted">
        {t('common.sampleTerms')}
      </Text>
      <ResourceView state={packages} emptyTitle={t('error.unknown')} onRetry={packages.reload}>
        {(list) =>
          list
            .filter((p) => p.id !== 'postpaid' && p.id !== 'corporate')
            .map((p) => (
              <Card key={p.id}>
                <SectionHead title={p.name[lang]} />
                <DataRow label={t('balance.callRate')} value={t('balance.perMinute', { amount: formatMoney(p.callRate, lang) })} />
                <DataRow label={t('balance.dataRate')} value={t('balance.perMb', { amount: formatMoney(p.dataRate, lang) })} />
                {account.data?.packageId === p.id ? (
                  <Pill tone="ok" label={t('balance.current')} />
                ) : (
                  <Button label={t('balance.choose')} variant="secondary" onPress={() => setPick(p.id)} />
                )}
              </Card>
            ))
        }
      </ResourceView>
      <Sheet
        visible={!!chosen}
        title={t('balance.confirm', { name: chosen?.name[lang] ?? '' })}
        onClose={() => setPick(null)}
      >
        <Text>{t('balance.confirmBody', { amount: formatMoney(chosen?.callRate ?? 0, lang) })}</Text>
        <ActionError action={action} />
        <Button
          label={t('common.confirm')}
          busy={action.busy}
          onPress={() =>
            void action.run(async () => {
              if (pick) await api.changePackage(pick)
              setPick(null)
            })
          }
        />
        <Button label={t('common.cancel')} variant="ghost" onPress={() => setPick(null)} />
      </Sheet>
    </Screen>
  )
}

/* ------------------------------- history -------------------------------- */

interface Range {
  from: number
  to: number
}
const ICONS: Record<UsageKind, IconName> = { calls: 'bell', data: 'globe', sms: 'ticket', subs: 'refresh' }
const KINDS: UsageKind[] = ['calls', 'data', 'sms', 'subs']
const usageText = (kind: UsageKind, n: number, t: ReturnType<typeof useTranslation>['t'], lang: Lang) =>
  kind === 'subs' ? formatMoney(n, lang) : t(`unit.${{ calls: 'voice', data: 'data', sms: 'sms' }[kind]}`, { n: formatQuantity(n, lang) })

export function UsageScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const approve = useApproval()
  const [days, setDays] = useState(7)
  const [range, setRange] = useState<Range>(() => ({ from: Date.now() - 7 * DAY, to: Date.now() }))
  const [custom, setCustom] = useState(false)
  const usage = useLive(`usage:${range.from}:${range.to}`, () =>
    api.getUsage(new Date(range.from), new Date(range.to)),
  )
  const open = async (kind: UsageKind) => {
    // Who was called, and when, is shown only after the PIN (HIS-06).
    if (kind === 'subs' || (await approve())) nav.navigate('UsageDetail', { kind, ...range })
  }
  return (
    <Screen>
      <OfflineBanner />
      <Chips
        scroll
        value={days}
        items={[
          ...[7, 30, 60, 90].map((d) => ({ id: d, label: t('usage.last', { n: formatQuantity(d, lang) }) })),
          { id: 0, label: t('usage.custom') },
        ]}
        onChange={(d) => {
          if (d === 0) return setCustom(true)
          setDays(d)
          setRange({ from: Date.now() - d * DAY, to: Date.now() })
        }}
      />
      <Text variant="small" tone="muted">
        {formatDate(new Date(range.from), lang)} – {formatDate(new Date(range.to), lang)}
      </Text>
      <ResourceView state={usage} emptyTitle={t('usage.none')} onRetry={usage.reload}>
        {(u) => (
          <>
            {KINDS.map((kind) => (
              <ListRow
                key={kind}
                icon={ICONS[kind]}
                title={t(`usage.${kind}`)}
                right={usageText(kind, u[kind], t, lang)}
                onPress={() => void open(kind)}
              />
            ))}
            <Text variant="caption" tone="muted">
              {t('usage.updated', { time: formatDateTime(u.updatedAt, lang) })}
            </Text>
          </>
        )}
      </ResourceView>
      <Button label={t('item.purchases')} variant="secondary" onPress={() => nav.navigate('Purchases')} />
      <DateSheet
        visible={custom}
        onClose={() => setCustom(false)}
        onPick={(next) => {
          setDays(0)
          setRange(next)
          setCustom(false)
        }}
      />
    </Screen>
  )
}

/** YYYY-MM-DD in either digit set, as a Dhaka day. */
function parseDay(text: string, endOfDay: boolean): number {
  const day = toLatinDigits(text.trim())
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return NaN
  return Date.parse(`${day}T${endOfDay ? '23:59:59' : '00:00:00'}+06:00`)
}

function DateSheet({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean
  onClose: () => void
  onPick: (range: Range) => void
}) {
  const { t } = useTranslation()
  const action = useAction()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const show = () =>
    void action.run(async () => {
      const range = { from: parseDay(from, false), to: Math.min(parseDay(to, true), Date.now()) }
      // The server rules on the range, so the message is the same everywhere.
      await api.getUsage(new Date(range.from), new Date(range.to))
      onPick(range)
    })
  return (
    <Sheet visible={visible} title={t('usage.custom')} onClose={onClose}>
      <ActionError action={action} />
      <Field label={t('usage.from')} help={t('usage.format')} value={from} onChangeText={setFrom} placeholder="2026-12-01" maxLength={10} />
      <Field label={t('usage.to')} value={to} onChangeText={setTo} placeholder="2026-12-31" maxLength={10} />
      <Button label={t('usage.show')} onPress={show} busy={action.busy} disabled={from.length < 10 || to.length < 10} />
      <Button label={t('common.cancel')} variant="ghost" onPress={onClose} />
    </Sheet>
  )
}

export function UsageDetailScreen({ route }: RouteProps<Range & { kind: UsageKind }>) {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const { kind, from, to } = route.params
  useEffect(() => nav.setOptions({ title: t(`usage.${kind}`) }), [nav, t, kind])
  const list = useLive(`detail:${kind}:${from}:${to}`, () =>
    api.getUsageDetail(kind, new Date(from), new Date(to)),
  )
  return (
    <Screen>
      <ResourceView
        state={{ ...list, isEmpty: list.data?.length === 0 }}
        emptyTitle={t(kind === 'subs' ? 'usage.noSubs' : 'usage.none')}
        onRetry={list.reload}
      >
        {(entries) =>
          entries.map((e) => (
            <ListRow
              key={e.id}
              title={e.peer ?? t('usage.mobileData')}
              identifierTitle={!!e.peer}
              subtitle={formatDateTime(e.at, lang)}
              right={
                kind === 'data'
                  ? t('unit.mb', { n: formatQuantity(e.amount, lang) })
                  : usageText(kind, e.amount, t, lang)
              }
            />
          ))
        }
      </ResourceView>
    </Screen>
  )
}

export function PurchasesScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const { space } = useTheme()
  const orders = useLive('orders', () => api.getOrders())
  const total = useMemo(
    () => (orders.data ?? []).filter((o) => o.state === 'complete').reduce((n, o) => n + o.amount, 0),
    [orders.data],
  )
  return (
    <Screen>
      <ResourceView
        state={{ ...orders, isEmpty: orders.data?.length === 0 }}
        emptyTitle={t('purchases.none')}
        emptyBody={t('purchases.noneBody')}
        onRetry={orders.reload}
      >
        {(list) => (
          <>
            <Card>
              <DataRow label={t('purchases.total')} value={formatMoney(total, lang)} />
            </Card>
            {list.map((o) => (
              <View key={o.id} style={{ gap: space.s1 }}>
                <ListRow
                  title={orderTitle(o, t, lang)}
                  subtitle={`${formatDateTime(o.createdAt, lang)} · ${t(`method.${o.method}`)} · ${t(`state.${o.state}`)}`}
                  right={formatMoney(o.amount, lang)}
                  rightTone={stateTone(o.state)}
                  onPress={() => nav.navigate('Result', { id: o.id })}
                />
              </View>
            ))}
          </>
        )}
      </ResourceView>
    </Screen>
  )
}

export function BillsScreen() {
  const { t } = useTranslation()
  const nav = useNav()
  const { who } = useAuth()
  if (who === 'postpaid') return <BillList />
  // Listed for everyone, so say why it is empty and what to use instead (SVC-02).
  return (
    <Screen>
      <Card>
        <EmptyState
          icon="invoice"
          title={t('bill.postpaidOnly')}
          body={t(who === 'corporate' ? 'billing.company' : 'bill.useHistory')}
        />
        <Button label={t('item.usage')} variant="secondary" onPress={() => nav.navigate('Usage')} />
      </Card>
    </Screen>
  )
}

function BillList() {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const approve = useApproval()
  const [scope, setScope] = useState<'local' | 'roaming'>('local')
  const [open, setOpen] = useState<string | null>(null)
  const bills = useLive(`bills:${scope}`, () => api.getBills(scope === 'roaming'))
  const month = (iso: string) =>
    new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', { month: 'long', year: 'numeric' }).format(new Date(iso))
  const bill = bills.data?.find((b) => b.id === open)
  return (
    <Screen>
      <OfflineBanner />
      <Button label={t('item.payBill')} icon="bolt" onPress={() => nav.navigate('PayBill')} />
      <Chips
        value={scope}
        onChange={setScope}
        items={[
          { id: 'local', label: t('bill.local') },
          { id: 'roaming', label: t('bill.roaming') },
        ]}
      />
      <ResourceView state={bills} emptyTitle={t('usage.none')} onRetry={bills.reload}>
        {(list) =>
          list.map((b) => (
            <ListRow
              key={b.id}
              icon="invoice"
              title={month(b.month)}
              right={formatMoney(b.total, lang)}
              onPress={() => void approve().then((ok) => ok && setOpen(b.id))}
            />
          ))
        }
      </ResourceView>
      <Text variant="caption" tone="muted">
        {t('bill.note')}
      </Text>
      <Sheet visible={!!bill} title={bill ? month(bill.month) : ''} onClose={() => setOpen(null)}>
        {bill ? (
          <>
            <DataRow label={t('usage.calls')} value={formatMoney(bill.calls, lang)} />
            <DataRow label={t('usage.data')} value={formatMoney(bill.data, lang)} />
            <DataRow label={t('bill.other')} value={formatMoney(bill.other, lang)} />
            <DataRow label={t('checkout.total')} value={formatMoney(bill.total, lang)} />
          </>
        ) : null}
        <Button label={t('common.close')} onPress={() => setOpen(null)} />
      </Sheet>
    </Screen>
  )
}
