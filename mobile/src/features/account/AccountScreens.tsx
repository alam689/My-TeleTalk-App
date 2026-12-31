import { useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { api } from '../../api'
import type { ConsentId, Profile } from '../../api/types'
import {
  ActionError,
  Chips,
  OfflineBanner,
  Sheet,
  ToggleRow,
  useLang,
} from '../../components/controls'
import type { IconName } from '../../components/Icon'
import {
  Banner,
  Button,
  Card,
  DataRow,
  Field,
  IconButton,
  ListRow,
  ResourceView,
  Screen,
  SectionHead,
  Text,
} from '../../components/ui'
import { env } from '../../env'
import { applyLang } from '../../i18n'
import { formatDate, formatQuantity } from '../../i18n/format'
import { setOnlineForTesting, useIsOnline } from '../../lib/net'
import { useAction, useLive } from '../../lib/useLive'
import { useNav } from '../../shell/nav'
import { useTheme } from '../../theme/ThemeProvider'
import { useApproval } from '../auth/Approval'
import { useAuth, useSession } from '../auth/AuthProvider'
import { OtpForm } from '../auth/OtpForm'
import { allItems, shortcutsFor } from '../home/menu'
import { saveShortcuts, useShortcuts } from '../home/shortcuts'
import { OfferCard } from '../offers/OfferCard'

export function SettingsScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const { theme, toggle } = useTheme()
  const { session } = useAuth()
  const online = useIsOnline()
  const rows: [string, IconName][] = [
    ['Profile', 'user'],
    ['Interests', 'check'],
    ['Security', 'lock'],
    ['Privacy', 'shield'],
  ]
  return (
    <Screen>
      <Card>
        <Button
          label={t('lang.switchTo')}
          icon="globe"
          variant="secondary"
          onPress={() => void applyLang(lang === 'bn' ? 'en' : 'bn')}
        />
        <Button
          label={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
          icon={theme === 'dark' ? 'sun' : 'moon'}
          variant="secondary"
          onPress={toggle}
        />
        {env.useMockApi ? (
          <ToggleRow
            title={t('demo.offline')}
            value={!online}
            onChange={(off) => setOnlineForTesting(!off)}
          />
        ) : null}
      </Card>
      {session ? (
        <>
          <Card>
            <ConsentToggle id="marketing" />
          </Card>
          {rows.map(([screen, icon]) => (
            <ListRow
              key={screen}
              icon={icon}
              title={t(`account.${screen}`)}
              onPress={() => nav.navigate(screen)}
            />
          ))}
          <Button
            label={t('account.DeleteAccount')}
            variant="danger"
            onPress={() => nav.navigate('DeleteAccount')}
          />
        </>
      ) : null}
    </Screen>
  )
}

export function ProfileScreen() {
  const { t } = useTranslation()
  const profile = useLive('profile', () => api.getProfile())
  return (
    <Screen>
      <ResourceView state={profile} emptyTitle={t('error.unknown')} onRetry={profile.reload}>
        {(p) => <ProfileForm profile={p} />}
      </ResourceView>
    </Screen>
  )
}

function ProfileForm({ profile }: { profile: Profile }) {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const session = useSession()
  const action = useAction()
  const [form, setForm] = useState(profile)
  const set = <K extends keyof Profile>(key: K, value: Profile[K]) =>
    setForm({ ...form, [key]: value })
  return (
    <Card>
      <Field
        label={t('profile.name')}
        help={t('profile.nameHelp')}
        value={form.displayName}
        onChangeText={(v) => set('displayName', v)}
        placeholder={session.name[lang]}
        maxLength={40}
      />
      <Text variant="small" tone="soft" weight="600">
        {t('profile.gender')}
      </Text>
      <Chips
        value={form.gender || 'none'}
        items={(['none', 'female', 'male', 'other'] as const).map((id) => ({
          id,
          label: t(`gender.${id}`),
        }))}
        onChange={(id) => set('gender', id === 'none' ? '' : id)}
      />
      <Field
        label={t('profile.location')}
        value={form.location}
        onChangeText={(v) => set('location', v)}
        maxLength={60}
      />
      <Field
        label={t('profile.email')}
        value={form.email}
        onChangeText={(v) => set('email', v.trim())}
        keyboardType="email-address"
        autoCapitalize="none"
        maxLength={80}
      />
      <DataRow label={t('profile.birth')} value={form.birth} identifier />
      <Text variant="caption" tone="muted">
        {t('profile.birthHelp')}
      </Text>
      <ActionError action={action} />
      <Button
        label={t('common.save')}
        busy={action.busy}
        onPress={() =>
          void action.run(async () => {
            const { interests: _interests, birth: _birth, ...patch } = form
            await api.saveProfile(patch)
            nav.goBack()
          })
        }
      />
    </Card>
  )
}

const INTERESTS = ['cricket', 'music', 'news', 'study', 'games', 'travel']

export function InterestsScreen() {
  const { t } = useTranslation()
  const { space } = useTheme()
  const profile = useLive('profile', () => api.getProfile())
  const picked = profile.data?.interests ?? []
  const action = useAction()
  return (
    <Screen>
      <Card>
        <ConsentToggle id="personal" />
      </Card>
      <SectionHead title={t('interests.title')} />
      <ActionError action={action} />
      <View style={{ gap: space.s1 }}>
        {INTERESTS.map((id) => (
          <Card key={id} style={{ paddingVertical: space.s2 }}>
            <ToggleRow
              title={t(`interest.${id}`)}
              value={picked.includes(id)}
              onChange={(on) => void action.send(() => api.setInterest(id, on))}
            />
          </Card>
        ))}
      </View>
    </Screen>
  )
}

function ConsentToggle({ id }: { id: ConsentId }) {
  const { t } = useTranslation()
  const lang = useLang()
  const consents = useLive('consents', () => api.getConsents())
  const c = consents.data?.[id]
  const action = useAction()
  return (
    <>
      <ToggleRow
        title={t(`consent.${id}`)}
        note={
          c
            ? t(c.given ? 'consent.given' : 'consent.off', { date: formatDate(c.at, lang) })
            : ' '
        }
        value={!!c?.given}
        onChange={(on) => void action.send(() => api.setConsent(id, on))}
      />
      <ActionError action={action} />
    </>
  )
}

export function PrivacyScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const nav = useNav()
  const session = useSession()
  const profile = useLive('profile', () => api.getProfile())
  const [open, setOpen] = useState(false)
  const p = profile.data
  const none = t('consent.none')
  return (
    <Screen>
      <Card>
        <SectionHead title={t('consent.title')} />
        <ConsentToggle id="marketing" />
        <ConsentToggle id="personal" />
        <ConsentToggle id="location" />
        <Text variant="caption" tone="muted">
          {t('consent.always')}
        </Text>
      </Card>
      <Card>
        <SectionHead title={t('consent.data')} />
        <Button label={t('consent.view')} variant="secondary" onPress={() => setOpen(true)} />
        <Button
          label={t('consent.correct')}
          variant="secondary"
          onPress={() => nav.navigate('Profile')}
        />
        <Button
          label={t('account.DeleteAccount')}
          variant="danger"
          onPress={() => nav.navigate('DeleteAccount')}
        />
      </Card>
      <Sheet visible={open} title={t('consent.data')} onClose={() => setOpen(false)}>
        <DataRow label={t('profile.name')} value={p?.displayName || session.name[lang]} />
        <DataRow label={t('common.teletalkNumber')} value={session.msisdn} identifier />
        <DataRow label={t('profile.gender')} value={t(`gender.${p?.gender || 'none'}`)} />
        <DataRow label={t('profile.location')} value={p?.location || none} />
        <DataRow label={t('profile.email')} value={p?.email || none} />
        <DataRow
          label={t('interests.title')}
          value={p?.interests.map((i) => t(`interest.${i}`)).join(', ') || none}
        />
        <Button label={t('common.close')} onPress={() => setOpen(false)} />
      </Sheet>
    </Screen>
  )
}

export function SecurityScreen() {
  const { t } = useTranslation()
  const nav = useNav()
  const approve = useApproval()
  const action = useAction()
  const [mode, setMode] = useState<'idle' | 'new' | 'saved'>('idle')
  const [pin, setPin] = useState('')
  return (
    <Screen>
      {mode === 'saved' ? <Banner tone="ok" icon="check" text={t('pin.saved')} /> : null}
      <Card>
        <Text variant="small" tone="muted">
          {t('pin.intro')}
        </Text>
        {mode === 'new' ? (
          <>
            <Field
              label={t('pin.new')}
              help={t('pin.newHelp')}
              value={pin}
              onChangeText={setPin}
              identifier
              secureTextEntry
              maxLength={4}
              autoFocus
            />
            <ActionError action={action} />
            <Button
              label={t('common.save')}
              busy={action.busy}
              disabled={pin.length < 4}
              onPress={() =>
                void action.run(async () => {
                  await api.changePin(pin)
                  setPin('')
                  setMode('saved')
                })
              }
            />
          </>
        ) : (
          <>
            <Button
              label={t('pin.change')}
              icon="lock"
              onPress={() => void approve().then((ok) => ok && setMode('new'))}
            />
            <Button
              label={t('pin.forgot')}
              variant="secondary"
              onPress={() => nav.navigate('ResetPin')}
            />
          </>
        )}
      </Card>
    </Screen>
  )
}

export function ResetPinScreen() {
  const { t } = useTranslation()
  const session = useSession()
  const nav = useNav()
  const action = useAction()
  const [step, setStep] = useState<'start' | 'code' | 'done'>('start')
  const [pin, setPin] = useState('')
  return (
    <Screen>
      <Card>
        {step === 'start' ? (
          <>
            <Field
              label={t('pin.new')}
              help={t('pin.newHelp')}
              value={pin}
              onChangeText={setPin}
              identifier
              secureTextEntry
              maxLength={4}
              autoFocus
            />
            <ActionError action={action} />
            <Button
              label={t('login.sendCode')}
              busy={action.busy}
              disabled={pin.length < 4}
              onPress={() =>
                void action.run(async () => {
                  await api.requestOtp(session.msisdn, 'pin')
                  setStep('code')
                })
              }
            />
          </>
        ) : step === 'code' ? (
          <OtpForm
            msisdn={session.msisdn}
            purpose="pin"
            submitLabel={t('common.save')}
            onCode={async (code) => {
              await api.resetPin(code, pin)
              setStep('done')
            }}
          />
        ) : (
          <>
            <Banner tone="ok" icon="check" text={t('pin.saved')} />
            <Button label={t('common.done')} onPress={nav.goBack} />
          </>
        )}
      </Card>
    </Screen>
  )
}

export function DeleteAccountScreen() {
  const { t } = useTranslation()
  const nav = useNav()
  const { signOut } = useAuth()
  const action = useAction()
  const [sure, setSure] = useState(false)
  return (
    <Screen>
      <Card>
        <SectionHead title={t('delete.gone')} />
        <Text>{t('delete.goneBody')}</Text>
      </Card>
      <Card>
        <SectionHead title={t('delete.kept')} />
        <Text>{t('delete.keptBody')}</Text>
      </Card>
      <Text tone="muted">{t('delete.sim')}</Text>
      <Button label={t('delete.button')} variant="danger" onPress={() => setSure(true)} />
      <Button label={t('delete.keep')} variant="secondary" onPress={nav.goBack} />
      <Sheet visible={sure} title={t('delete.sure')} onClose={() => setSure(false)}>
        <Text>{t('delete.sureBody')}</Text>
        <ActionError action={action} />
        <Button
          label={t('delete.button')}
          variant="danger"
          busy={action.busy}
          onPress={() =>
            void action.run(async () => {
              await api.deleteAccount()
              signOut()
            })
          }
        />
        <Button label={t('common.cancel')} variant="ghost" onPress={() => setSure(false)} />
      </Sheet>
    </Screen>
  )
}

export function FavouritesScreen() {
  const { t } = useTranslation()
  const nav = useNav()
  const list = useLive('favourites', () => api.getFavourites())
  return (
    <Screen>
      <ResourceView
        state={{ ...list, isEmpty: list.data?.length === 0 }}
        emptyIcon="gift"
        emptyTitle={t('favourites.none')}
        emptyBody={t('favourites.noneBody')}
        onRetry={list.reload}
      >
        {(offers) =>
          offers.map((o) => (
            <OfferCard
              key={o.id}
              offer={o}
              onPress={() => nav.navigate('Checkout', { id: o.id })}
            />
          ))
        }
      </ResourceView>
    </Screen>
  )
}

export function ShortcutsScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const { colors, space, radius } = useTheme()
  const { who } = useAuth()
  const ids = useShortcuts()
  const shown = shortcutsFor(who, ids)
  const more = allItems().filter((i) => i.for.includes(who) && !ids.includes(i.id))
  const up = (id: string, before: string) => {
    const next = [...ids]
    const [a, b] = [next.indexOf(id), next.indexOf(before)]
    ;[next[a], next[b]] = [before, id]
    saveShortcuts(next)
  }
  return (
    <Screen>
      <SectionHead title={t('shortcuts.shown', { n: formatQuantity(shown.length, lang) })} />
      {shown.map((item, i) => (
        <View
          key={item.id}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingLeft: space.s3,
            borderRadius: radius.base,
            backgroundColor: colors.surface,
          }}
        >
          <Text variant="small" weight="600" style={{ flex: 1 }}>
            {t(`item.${item.id}`)}
          </Text>
          {i > 0 ? (
            <View style={{ transform: [{ rotate: '-90deg' }] }}>
              <IconButton
                name="chevron"
                label={t('shortcuts.up', { name: t(`item.${item.id}`) })}
                onPress={() => up(item.id, shown[i - 1]!.id)}
              />
            </View>
          ) : null}
          <IconButton
            name="close"
            label={t('shortcuts.remove', { name: t(`item.${item.id}`) })}
            onPress={() => saveShortcuts(ids.filter((x) => x !== item.id))}
          />
        </View>
      ))}
      {more.length ? <SectionHead title={t('shortcuts.more')} /> : null}
      {more.map((item) => (
        <ListRow
          key={item.id}
          icon="plus"
          title={t(`item.${item.id}`)}
          onPress={() => saveShortcuts([...ids, item.id])}
        />
      ))}
    </Screen>
  )
}
