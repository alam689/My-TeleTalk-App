import { useState } from 'react'
import { Linking, Share, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { api } from '../../api'
import { TIERS, type FreePack, type LinkedAccount, type Subscription, type SubscriptionKind } from '../../api/member'
import { isMobile, taka } from '../../api/rules'
import { ActionError, Bar, DemoBox, OfflineBanner, Sheet, useLang } from '../../components/controls'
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
  maskMsisdn,
} from '../../i18n/format'
import { useAction, useLive, useRequestKey } from '../../lib/useLive'
import { useNav } from '../../shell/nav'
import { useApproval } from '../auth/Approval'
import { useAuth } from '../auth/AuthProvider'
import { offerTitle, validity } from '../offers/describe'

/* -------------------------------- rewards -------------------------------- */

export const RewardsScreen = () => (
  <Screen>
    <OfflineBanner />
    <RewardsBody />
  </Screen>
)

export function RewardsBody() {
  const { t } = useTranslation()
  const lang = useLang()
  const approve = useApproval()
  const action = useAction()
  const keyFor = useRequestKey()
  const rewards = useLive('rewards', () => api.getRewards())
  const packs = useLive('free-packs', () => api.getFreePacks())
  const [pick, setPick] = useState<FreePack | null>(null)
  const [gifting, setGifting] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const [to, setTo] = useState('')
  const [amount, setAmount] = useState('')
  const n = (value: number) => formatQuantity(value, lang)
  const close = () => {
    setPick(null)
    setGifting(false)
    action.setError(null)
  }
  return (
    <ResourceView state={rewards} emptyTitle={t('error.unknown')} onRetry={rewards.reload}>
      {(r) => {
        const next = TIERS[TIERS.findIndex((x) => x.id === r.tier) + 1]
        return (
          <>
            {done ? <Banner tone="ok" icon="check" text={t(done)} /> : null}
            <Card tone="brand">
              <Text variant="caption" tone="onBrand">
                {t('rewards.have')}
              </Text>
              <Text variant="display" tone="onBrand">
                {n(r.points)}
              </Text>
              <Text variant="small" tone="onBrand">
                {t('rewards.expiring', { n: n(r.expiring.points), date: formatDate(r.expiring.at, lang) })}
              </Text>
            </Card>
            <Card>
              <SectionHead title={t(`tier.${r.tier}`)} />
              {next ? (
                <>
                  <Bar value={r.earned / next.at} />
                  <Text variant="small">
                    {t('rewards.next', { n: n(next.at - r.earned), tier: t(`tier.${next.id}`) })}
                  </Text>
                </>
              ) : (
                <Text variant="small">{t('rewards.top')}</Text>
              )}
              <Text variant="small" tone="muted">
                {t(`tier.${r.tier}Benefit`)}
              </Text>
              <Text variant="caption" tone="muted">
                {t('rewards.sample')}
              </Text>
            </Card>
            <Button label={t('rewards.gift')} icon="gift" variant="secondary" onPress={() => setGifting(true)} />
            <SectionHead title={t('rewards.free')} />
            {packs.data?.map((p) => (
              <ListRow
                key={p.id}
                title={offerTitle(p, t, lang)}
                subtitle={validity(p.days, t, lang)}
                right={t('rewards.points', { n: n(p.points) })}
                rightTone={p.points <= r.points ? 'brand' : 'muted'}
                onPress={() => {
                  setDone(null)
                  setPick(p)
                }}
              />
            ))}
            <SectionHead title={t('rewards.history')} />
            {r.history.map((h) => (
              <ListRow
                key={h.id}
                title={h.what[lang]}
                subtitle={formatDate(h.at, lang)}
                right={`${h.points > 0 ? '+' : '−'}${n(Math.abs(h.points))}`}
                rightTone={h.points > 0 ? 'ok' : 'muted'}
              />
            ))}
            <Sheet visible={!!pick} title={pick ? offerTitle(pick, t, lang) : ''} onClose={close}>
              {pick ? (
                <>
                  <DataRow label={t('rewards.cost')} value={t('rewards.points', { n: n(pick.points) })} />
                  <DataRow label={t('balance.until')} value={validity(pick.days, t, lang)} />
                  <ActionError action={action} />
                  <Button
                    label={t('rewards.take')}
                    busy={action.busy}
                    onPress={() =>
                      void action.run(async () => {
                        // Points left make the key: the same pack can be taken again later.
                        await api.redeem(pick.id, keyFor(`${pick.id}:${r.points}`))
                        setDone('rewards.taken')
                        close()
                      })
                    }
                  />
                </>
              ) : null}
              <Button label={t('common.cancel')} variant="ghost" onPress={close} />
            </Sheet>
            <Sheet visible={gifting} title={t('rewards.gift')} onClose={close}>
              <Field label={t('common.teletalkNumber')} value={to} onChangeText={setTo} identifier maxLength={11} />
              <Field label={t('rewards.howMany')} value={amount} onChangeText={setAmount} identifier maxLength={5} />
              <ActionError action={action} />
              <Button
                label={t('transfer.send')}
                icon="lock"
                busy={action.busy}
                disabled={!isMobile(to) || !(taka(amount) > 0)}
                onPress={() =>
                  void action.run(async () => {
                    // Two sheets cannot be open at once on iOS.
                    setGifting(false)
                    if (!(await approve())) return
                    try {
                      await api.giftPoints(to, taka(amount), keyFor(`${to}:${amount}:${r.points}`))
                    } catch (err) {
                      setGifting(true)
                      throw err
                    }
                    setDone('rewards.gifted')
                    setAmount('')
                  })
                }
              />
              <Button label={t('common.cancel')} variant="ghost" onPress={close} />
            </Sheet>
          </>
        )
      }}
    </ResourceView>
  )
}

/* ---------------------------- linked accounts ---------------------------- */

export function LinkedScreen() {
  const { t } = useTranslation()
  const nav = useNav()
  const { session, signIn } = useAuth()
  const approve = useApproval()
  const action = useAction()
  const links = useLive('links', () => api.getLinks())
  const [adding, setAdding] = useState(false)
  const [number, setNumber] = useState('')
  const [leaving, setLeaving] = useState<string | null>(null)
  const act = (work: () => Promise<void>) => void action.run(work)

  const card = (l: LinkedAccount) => (
    <Card key={l.msisdn}>
      <Text weight="700" identifier>
        {l.msisdn}
      </Text>
      <Text variant="small" tone="muted">
        {t(`linked.${l.state}`)}
      </Text>
      {l.state === 'linked' ? (
        <>
          <Button
            label={t('linked.switch')}
            disabled={action.busy}
            onPress={() =>
              act(async () => {
                signIn(await api.switchTo(l.msisdn))
                nav.popTo('Main', { screen: 'Account' })
              })
            }
          />
          <Button label={t('linked.remove')} variant="secondary" onPress={() => setLeaving(l.msisdn)} />
        </>
      ) : l.state === 'asked' ? (
        <>
          <Button
            label={t('linked.approve')}
            icon="lock"
            disabled={action.busy}
            onPress={() =>
              act(async () => {
                // Approving lets them open this account, so it needs the PIN.
                if (await approve()) await api.answerLink(l.msisdn, true)
              })
            }
          />
          <Button
            label={t('linked.refuse')}
            variant="secondary"
            disabled={action.busy}
            onPress={() => act(() => api.answerLink(l.msisdn, false))}
          />
        </>
      ) : (
        <>
          <Button
            label={t('linked.withdraw')}
            variant="secondary"
            disabled={action.busy}
            onPress={() => act(() => api.unlink(l.msisdn))}
          />
          <DemoBox
            title={t('linked.demo')}
            options={[
              { label: t('linked.approve'), value: true, outcome: 'ok' },
              { label: t('linked.refuse'), value: false, outcome: 'fail' },
            ]}
            onPick={(yes) => act(() => api.answerLink(l.msisdn, yes))}
          />
        </>
      )}
    </Card>
  )
  return (
    <Screen>
      <OfflineBanner />
      <Card>
        <DataRow label={t('linked.now')} value={session?.msisdn ?? ''} identifier />
        <Text variant="caption" tone="muted">
          {t('linked.rule')}
        </Text>
      </Card>
      {adding ? null : <ActionError action={action} />}
      <ResourceView
        state={{ ...links, isEmpty: !links.data?.length }}
        emptyIcon="link"
        emptyTitle={t('linked.none')}
        onRetry={links.reload}
      >
        {(list) => list.map(card)}
      </ResourceView>
      <Button label={t('linked.add')} icon="plus" variant="secondary" onPress={() => setAdding(true)} />
      <Sheet visible={adding} title={t('linked.add')} onClose={() => setAdding(false)}>
        <Text variant="small">{t('linked.addBody')}</Text>
        <Field label={t('common.teletalkNumber')} value={number} onChangeText={setNumber} identifier maxLength={11} />
        <ActionError action={action} />
        <Button
          label={t('linked.send')}
          busy={action.busy}
          disabled={!isMobile(number)}
          onPress={() =>
            act(async () => {
              await api.requestLink(number)
              setNumber('')
              setAdding(false)
            })
          }
        />
        <Button label={t('common.cancel')} variant="ghost" onPress={() => setAdding(false)} />
      </Sheet>
      <Sheet visible={!!leaving} title={t('linked.remove')} onClose={() => setLeaving(null)}>
        <Text>{t('linked.removeBody', { number: leaving ?? '' })}</Text>
        <Button
          label={t('linked.remove')}
          variant="danger"
          busy={action.busy}
          onPress={() =>
            act(async () => {
              if (leaving) await api.unlink(leaving)
              setLeaving(null)
            })
          }
        />
        <Button label={t('common.cancel')} variant="ghost" onPress={() => setLeaving(null)} />
      </Sheet>
    </Screen>
  )
}

/* ---------------------------------- FnF ---------------------------------- */

export function FnfScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const action = useAction()
  const fnf = useLive('fnf', () => api.getFnf())
  const [number, setNumber] = useState('')
  return (
    <Screen>
      <OfflineBanner />
      <ResourceView state={fnf} emptyTitle={t('error.unknown')} onRetry={fnf.reload}>
        {(f) =>
          !f.eligible ? (
            <Card>
              <EmptyState icon="people" title={t('fnf.title')} body={t('fnf.notEligible')} />
              <Button
                label={t('faq.call')}
                variant="secondary"
                onPress={() => void Linking.openURL('tel:121').catch(() => undefined)}
              />
            </Card>
          ) : (
            <>
              <Card>
                <Text weight="700">{t('fnf.title')}</Text>
                <Text variant="small" tone="muted">
                  {t('fnf.body', { n: formatQuantity(f.limit, lang), rate: formatMoney(f.rate, lang) })}
                </Text>
              </Card>
              {f.numbers.map((x) => (
                <Card key={x}>
                  <Text weight="700" identifier>
                    {x}
                  </Text>
                  <Button
                    label={t('fnf.remove')}
                    variant="secondary"
                    disabled={action.busy}
                    onPress={() => void action.run(() => api.removeFnf(x))}
                  />
                </Card>
              ))}
              <ActionError action={action} />
              {f.numbers.length < f.limit ? (
                <Card>
                  <Field label={t('fnf.number')} value={number} onChangeText={setNumber} identifier maxLength={11} />
                  <Button
                    label={t('fnf.add')}
                    icon="plus"
                    busy={action.busy}
                    disabled={!isMobile(number)}
                    onPress={() =>
                      void action.run(async () => {
                        await api.addFnf(number)
                        setNumber('')
                      })
                    }
                  />
                </Card>
              ) : (
                <Banner tone="brand" icon="help" text={t('error.fnfFull')} />
              )}
              <Text variant="caption" tone="muted">
                {t('common.sampleTerms')}
              </Text>
            </>
          )
        }
      </ResourceView>
    </Screen>
  )
}

/* -------------------------------- referral ------------------------------- */

export function ReferScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const referral = useLive('referral', () => api.getReferral())
  return (
    <Screen>
      <ResourceView state={referral} emptyTitle={t('error.unknown')} onRetry={referral.reload}>
        {(r) => {
          const points = formatQuantity(r.reward, lang)
          return (
            <>
              <Card>
                <Text weight="700">{t('refer.title', { n: points })}</Text>
                <Text variant="small" tone="muted">
                  {t('refer.body')}
                </Text>
                <Text variant="caption" tone="muted">
                  {t('refer.code')}
                </Text>
                <Text variant="title" identifier tone="brand">
                  {r.code}
                </Text>
                <Button
                  label={t('refer.share')}
                  onPress={() =>
                    void Share.share({ message: t('refer.message', { code: r.code }) }).catch(() => undefined)
                  }
                />
              </Card>
              <SectionHead title={t('refer.friends')} />
              {r.friends.map((f) => (
                <ListRow
                  key={f.id}
                  title={maskMsisdn(f.msisdn)}
                  identifierTitle
                  subtitle={formatDate(f.at, lang)}
                  right={t('rewards.points', { n: formatQuantity(f.points, lang) })}
                  rightTone="ok"
                />
              ))}
            </>
          )
        }}
      </ResourceView>
    </Screen>
  )
}

/* ----------------------------- subscriptions ----------------------------- */

export const SubscriptionsScreen = () => (
  <Screen>
    <OfflineBanner />
    <SubscriptionsBody kind="service" />
  </Screen>
)
export const DigitalScreen = () => (
  <Screen>
    <OfflineBanner />
    <SubscriptionsBody kind="digital" />
  </Screen>
)

export function SubscriptionsBody({ kind }: { kind: SubscriptionKind }) {
  const { t } = useTranslation()
  const lang = useLang()
  const action = useAction()
  const keyFor = useRequestKey()
  const subs = useLive(`subs:${kind}`, () => api.getSubscriptions(kind))
  const [pick, setPick] = useState<Subscription | null>(null)
  const [round, setRound] = useState(0)
  const close = () => {
    setPick(null)
    action.setError(null)
  }
  const price = (s: Subscription) => `${formatMoney(s.price, lang)} / ${validity(s.days, t, lang)}`
  const row = (s: Subscription) => (
    <Card key={s.id}>
      <SectionHead title={s.name[lang]} />
      <Text variant="small" tone="muted">
        {s.about[lang]}
      </Text>
      <DataRow label={t('subs.price')} value={price(s)} />
      {s.renews ? <DataRow label={t('subs.renews')} value={formatDate(s.renews, lang)} /> : null}
      <Button
        label={t(s.renews ? 'subs.stop' : 'subs.start')}
        variant="secondary"
        onPress={() => setPick(s)}
      />
    </Card>
  )
  return (
    <ResourceView state={subs} emptyTitle={t('usage.noSubs')} onRetry={subs.reload}>
      {(list) => {
        const active = list.filter((s) => s.renews)
        const rest = list.filter((s) => !s.renews)
        return (
          <>
            <SectionHead title={t('subs.active', { n: formatQuantity(active.length, lang) })} />
            {active.length ? active.map(row) : <Text tone="muted">{t('usage.noSubs')}</Text>}
            {rest.length ? <SectionHead title={t('subs.more')} /> : null}
            {rest.map(row)}
            <Sheet
              visible={!!pick}
              title={pick ? t(pick.renews ? 'subs.stopTitle' : 'subs.startTitle', { name: pick.name[lang] }) : ''}
              onClose={close}
            >
              {pick ? (
                <>
                  <Text>
                    {pick.renews
                      ? t('subs.stopBody')
                      : t('subs.startBody', { amount: formatMoney(pick.price, lang), days: validity(pick.days, t, lang) })}
                  </Text>
                  <ActionError action={action} />
                  <Button
                    label={t(pick.renews ? 'subs.stop' : 'subs.start')}
                    variant={pick.renews ? 'danger' : 'primary'}
                    busy={action.busy}
                    onPress={() =>
                      void action.run(async () => {
                        if (pick.renews) await api.stopSubscription(pick.id)
                        else await api.startSubscription(pick.id, keyFor(`${pick.id}:${round}`))
                        setRound(round + 1)
                        close()
                      })
                    }
                  />
                </>
              ) : null}
              <Button label={t('common.cancel')} variant="ghost" onPress={close} />
            </Sheet>
          </>
        )
      }}
    </ResourceView>
  )
}

/* ---------------------------- coupons, devices --------------------------- */

export function CouponsScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const coupons = useLive('coupons', () => api.getCoupons())
  return (
    <Screen>
      <ResourceView
        state={{ ...coupons, isEmpty: !coupons.data?.length }}
        emptyIcon="ticket"
        emptyTitle={t('coupon.none')}
        onRetry={coupons.reload}
      >
        {(list) =>
          list.map((c) => {
            const ready = !c.used && Date.parse(c.until) > Date.now()
            return (
              <Card key={c.id}>
                <Pill tone={ready ? 'ok' : 'muted'} label={t(c.used ? 'coupon.used' : ready ? 'coupon.ready' : 'coupon.ended')} />
                <Text variant="heading" weight="700" tone={ready ? 'brand' : 'muted'}>
                  {t('coupon.off', { amount: formatMoney(c.off, lang) })}
                </Text>
                <DataRow label={t('coupon.code')} value={c.code} identifier />
                <DataRow label={t('coupon.min')} value={formatMoney(c.min, lang)} />
                <DataRow label={t('coupon.until')} value={formatDate(c.until, lang)} />
              </Card>
            )
          })
        }
      </ResourceView>
      <Text variant="small" tone="muted">
        {t('coupon.how')}
      </Text>
      <Button label={t('offers.showBest')} onPress={() => nav.navigate('Main', { screen: 'Offers', params: { id: 'best' } })} />
    </Screen>
  )
}

export function DevicesScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const action = useAction()
  const devices = useLive('devices', () => api.getDevices())
  return (
    <Screen>
      <OfflineBanner />
      <Text variant="small" tone="muted">
        {t('devices.body')}
      </Text>
      <ActionError action={action} />
      <ResourceView state={devices} emptyTitle={t('error.unknown')} onRetry={devices.reload}>
        {(list) =>
          list.map((d) => (
            <Card key={d.id}>
              <View style={{ gap: 2 }}>
                <Text weight="700">{d.name[lang]}</Text>
                <Text variant="caption" tone="muted">
                  {t('devices.last', { time: formatDateTime(d.at, lang) })}
                </Text>
              </View>
              {d.current ? (
                <Pill tone="ok" label={t('devices.current')} />
              ) : (
                <Button
                  label={t('devices.signOut')}
                  variant="secondary"
                  disabled={action.busy}
                  onPress={() => void action.run(() => api.signOutDevice(d.id))}
                />
              )}
            </Card>
          ))
        }
      </ResourceView>
    </Screen>
  )
}
