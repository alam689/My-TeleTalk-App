import { useMemo, useRef, useState } from 'react'
import { Linking, Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { api, newKey } from '../../api'
import type { NoticeKind, Problem, Store } from '../../api/types'
import { ActionError, Chips, Sheet, useLang } from '../../components/controls'
import { Icon, type IconName } from '../../components/Icon'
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
import { formatDate, formatDateTime, formatQuantity } from '../../i18n/format'
import { useAction, useLive } from '../../lib/useLive'
import { useNav, type RouteProps } from '../../shell/nav'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuth } from '../auth/AuthProvider'

const call = (number: string) => void Linking.openURL(`tel:${number}`).catch(() => undefined)
const NOTICE_ICON: Record<NoticeKind, IconName> = { transaction: 'coin', alert: 'bell', offer: 'gift' }

export function NoticesScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const { colors, space } = useTheme()
  const [kind, setKind] = useState<NoticeKind | 'all'>('all')
  const notices = useLive('notices', () => api.getNotices())
  const action = useAction()
  const list = (notices.data ?? []).filter((n) => kind === 'all' || n.kind === kind)
  return (
    <Screen>
      <Chips
        scroll
        value={kind}
        onChange={setKind}
        items={(['all', 'transaction', 'alert', 'offer'] as const).map((id) => ({ id, label: t(`notice.${id}`) }))}
      />
      <ResourceView
        state={{ ...notices, isEmpty: list.length === 0 }}
        emptyIcon="bell"
        emptyTitle={t('notice.none')}
        onRetry={notices.reload}
      >
        {() => (
          <>
            {list.map((n) => (
              <Card key={n.id} style={n.unread ? { backgroundColor: colors.brandWash } : undefined}>
                <View style={{ flexDirection: 'row', gap: space.s3 }}>
                  <Icon name={NOTICE_ICON[n.kind]} color={colors.brand} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="small" weight="700">
                      {n.title[lang]}
                    </Text>
                    {n.body ? <Text variant="small">{n.body[lang]}</Text> : null}
                    <Text variant="caption" tone="muted">
                      {formatDateTime(n.at, lang)}
                    </Text>
                  </View>
                  {n.unread ? <Pill tone="brand" label={t('notice.new')} /> : null}
                </View>
              </Card>
            ))}
            <ActionError action={action} />
            {notices.data?.some((n) => n.unread) ? (
              <Button label={t('notice.read')} variant="secondary" onPress={() => void action.run(() => api.markNoticesRead())} />
            ) : null}
          </>
        )}
      </ResourceView>
    </Screen>
  )
}

export function WhatsNewScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  return (
    <Screen>
      {[2, 9, 20].map((daysAgo, i) => (
        <Card key={daysAgo}>
          <Text variant="caption" tone="muted">
            {formatDate(new Date(Date.now() - daysAgo * 86_400_000), lang)}
          </Text>
          <Text weight="700">{t(`news.${i}.title`)}</Text>
          <Text variant="small">{t(`news.${i}.body`)}</Text>
        </Card>
      ))}
    </Screen>
  )
}

export function StoresScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const { who } = useAuth()
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<Store['kind'] | 'all'>('all')
  const [near, setNear] = useState(false)
  const [asking, setAsking] = useState(false)
  const action = useAction()
  const stores = useLive('stores', () => api.getStores())
  const consents = useLive(`consents:${who}`, () => (who === 'guest' ? Promise.resolve(null) : api.getConsents()))

  const list = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const found = (stores.data ?? []).filter(
      (s) =>
        (kind === 'all' || s.kind === kind) &&
        [s.name.bn, s.name.en, s.area.bn, s.area.en].join(' ').toLowerCase().includes(needle),
    )
    return near ? [...found].sort((a, b) => a.km - b.km) : found
  }, [stores.data, query, kind, near])

  const toggleNear = () => {
    if (near || consents.data?.location.given) return setNear(!near)
    setAsking(true)
  }
  return (
    <Screen>
      <Field
        label={t('stores.search')}
        value={query}
        onChangeText={setQuery}
        placeholder={t('stores.hint')}
        autoCorrect={false}
        returnKeyType="search"
      />
      <Chips
        value={kind}
        onChange={setKind}
        items={(['all', 'care', 'point'] as const).map((id) => ({ id, label: t(`stores.${id}`) }))}
      />
      <Button
        label={t(near ? 'stores.nearOn' : 'stores.near')}
        icon={near ? 'check' : 'target'}
        variant="secondary"
        onPress={toggleNear}
      />
      <ResourceView
        state={{ ...stores, isEmpty: list.length === 0 }}
        emptyIcon="store"
        emptyTitle={t('stores.none')}
        onRetry={stores.reload}
      >
        {() =>
          list.map((s) => (
            <ListRow
              key={s.id}
              icon="store"
              title={s.name[lang]}
              subtitle={s.area[lang]}
              right={near ? t('stores.km', { n: formatQuantity(s.km, lang) }) : undefined}
            />
          ))
        }
      </ResourceView>
      <Text variant="caption" tone="muted">
        {t('stores.sample')}
      </Text>
      <Sheet visible={asking} title={t('stores.askTitle')} onClose={() => setAsking(false)}>
        <Text>{t('stores.askBody')}</Text>
        <Button
          label={t('stores.allow')}
          onPress={() => {
            if (who !== 'guest') void action.send(() => api.setConsent('location', true))
            setNear(true)
            setAsking(false)
          }}
        />
        <Button label={t('home.notNow')} variant="ghost" onPress={() => setAsking(false)} />
      </Sheet>
    </Screen>
  )
}

const PROBLEMS: Problem[] = ['noSignal', 'slowData', 'callDrop', 'poorSound']

export function ComplaintScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const action = useAction()
  const tickets = useLive('tickets', () => api.getTickets())
  const key = useRef(newKey())
  const [problem, setProblem] = useState<Problem | null>(null)
  const [place, setPlace] = useState('')
  const [details, setDetails] = useState('')
  const send = () =>
    void action.run(async () => {
      if (!problem) return
      const ticket = await api.raiseTicket({ problem, place, details }, key.current)
      key.current = newKey()
      setProblem(null)
      setPlace('')
      setDetails('')
      nav.navigate('Ticket', { id: ticket.id })
    })
  return (
    <Screen>
      <Card>
        <Text weight="700">{t('complaint.what')}</Text>
        <Chips
          value={problem}
          onChange={setProblem}
          items={PROBLEMS.map((id) => ({ id, label: t(`problem.${id}`) }))}
        />
        <Field
          label={t('complaint.where')}
          value={place}
          onChangeText={setPlace}
          placeholder={t('complaint.whereHint')}
          maxLength={80}
        />
        <Field label={t('complaint.more')} value={details} onChangeText={setDetails} maxLength={300} />
        <ActionError action={action} />
        <Button label={t('complaint.send')} onPress={send} busy={action.busy} disabled={!problem || !place.trim()} />
      </Card>
      {tickets.data?.length ? <SectionHead title={t('complaint.yours')} /> : null}
      {tickets.data?.map((ticket) => (
        <ListRow
          key={ticket.id}
          icon="alert"
          title={t(`problem.${ticket.problem}`)}
          subtitle={`${ticket.id} · ${formatDate(ticket.at, lang)}`}
          onPress={() => nav.navigate('Ticket', { id: ticket.id })}
        />
      ))}
    </Screen>
  )
}

export function TicketScreen({ route }: RouteProps<{ id: string }>) {
  const { t } = useTranslation()
  const lang = useLang()
  const { colors, space } = useTheme()
  const tickets = useLive('tickets', () => api.getTickets())
  const ticket = tickets.data?.find((x) => x.id === route.params.id) ?? null
  return (
    <Screen>
      <ResourceView state={{ ...tickets, data: ticket }} emptyTitle={t('error.unknown')} onRetry={tickets.reload}>
        {(x) => (
          <>
            <Banner tone="ok" icon="check" text={t('complaint.sent')} />
            <Card>
              <DataRow label={t('complaint.id')} value={x.id} identifier />
              <DataRow label={t('complaint.what')} value={t(`problem.${x.problem}`)} />
              <DataRow label={t('complaint.where')} value={x.place} />
              {x.details ? <DataRow label={t('complaint.more')} value={x.details} /> : null}
              <DataRow label={t('result.time')} value={formatDateTime(x.at, lang)} />
            </Card>
            <Card>
              {(['received', 'checking', 'solved'] as const).map((step, i) => (
                <View key={step} style={{ flexDirection: 'row', gap: space.s3, alignItems: 'center' }}>
                  <Icon name={i === 0 ? 'check' : 'clock'} color={i < 2 ? colors.brand : colors.muted} />
                  <Text variant="small" weight={i < 2 ? '600' : '400'} tone={i < 2 ? 'ink' : 'muted'}>
                    {t(`complaint.${step}`)}
                  </Text>
                </View>
              ))}
            </Card>
          </>
        )}
      </ResourceView>
    </Screen>
  )
}

export function FaqScreen() {
  const { t } = useTranslation()
  const { colors, space } = useTheme()
  const { who } = useAuth()
  const nav = useNav()
  const [open, setOpen] = useState<number | null>(0)
  return (
    <Screen>
      {[0, 1, 2, 3].map((i) => (
        <Card key={i}>
          <Pressable
            onPress={() => setOpen(open === i ? null : i)}
            accessibilityRole="button"
            aria-expanded={open === i}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.s3, minHeight: 44 }}
          >
            <Text weight="600" style={{ flex: 1 }}>
              {t(`faq.${i}.q`)}
            </Text>
            <View style={{ transform: [{ rotate: open === i ? '-90deg' : '90deg' }] }}>
              <Icon name="chevron" size={16} color={colors.muted} />
            </View>
          </Pressable>
          {open === i ? <Text variant="small">{t(`faq.${i}.a`)}</Text> : null}
        </Card>
      ))}
      <Button label={t('faq.call')} icon="help" onPress={() => call('121')} />
      {who === 'guest' ? null : (
        <Button label={t('item.feedback')} variant="secondary" onPress={() => nav.navigate('Feedback')} />
      )}
    </Screen>
  )
}

export function FeedbackScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const action = useAction()
  const [rating, setRating] = useState<number | null>(null)
  const [text, setText] = useState('')
  const [sent, setSent] = useState(false)
  if (sent)
    return (
      <Screen>
        <EmptyState icon="check" title={t('feedback.thanks')} />
        <Button label={t('common.done')} onPress={nav.goBack} />
      </Screen>
    )
  return (
    <Screen>
      <Card>
        <Text weight="700">{t('feedback.title')}</Text>
        <Chips
          value={rating}
          onChange={setRating}
          items={[1, 2, 3, 4, 5].map((n) => ({ id: n, label: formatQuantity(n, lang) }))}
        />
        <Text variant="caption" tone="muted">
          {t('feedback.scale')}
        </Text>
        <Field label={t('feedback.more')} value={text} onChangeText={setText} maxLength={500} />
        <ActionError action={action} />
        <Button
          label={t('feedback.send')}
          busy={action.busy}
          disabled={!rating}
          onPress={() =>
            void action.run(async () => {
              await api.sendFeedback(rating!, text)
              setSent(true)
            })
          }
        />
      </Card>
    </Screen>
  )
}

export function EmergencyNumbersScreen() {
  const { t } = useTranslation()
  return (
    <Screen>
      {['999', '109', '1098', '333'].map((n) => (
        <ListRow key={n} icon="shield" title={n} identifierTitle subtitle={t(`emergency.${n}`)} right={t('emergency.call')} rightTone="brand" onPress={() => call(n)} />
      ))}
    </Screen>
  )
}
