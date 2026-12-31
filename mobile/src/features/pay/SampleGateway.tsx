import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Order, PayChannel } from '../../api/types'
import { ActionError, DemoBox, Option, useLang } from '../../components/controls'
import { Banner, Button, Card, DataRow, Field, Text, type FieldProps } from '../../components/ui'
import { formatIdentifier, formatMoney, formatQuantity } from '../../i18n/format'
import type { Action } from '../../lib/useLive'

/**
 * A stand-in for the licensed gateway's own pages, so the whole payment can be
 * walked through. It is NOT part of the app that ships: card numbers, security
 * codes and wallet PINs must never reach Teletalk's app or server (NFR-14).
 * With a real gateway, open its page here and delete this file.
 *
 * What is typed stays in this component. It is compared with the demo values
 * below, never sent, saved or logged, and a real PIN or card is refused.
 */

type FieldId = 'wallet' | 'code' | 'pin' | 'card' | 'holder' | 'expiry' | 'cvv' | 'user' | 'password'
type Values = Partial<Record<FieldId, string>>

const TRIES = 3
const DECLINED_CARD = '4000000000000002'
const DEMO: Record<Exclude<FieldId, 'pin'>, string> = {
  wallet: '01800000000',
  code: '123456',
  card: '4111111111111111',
  holder: 'DEMO CUSTOMER',
  expiry: '12/30',
  cvv: '123',
  user: 'demo',
  password: 'demo123',
}
/** bKash PINs have five digits, Nagad's four. */
const PIN: Partial<Record<PayChannel, string>> = { bkash: '12345', nagad: '1234' }

const STEPS: Record<PayChannel, FieldId[][]> = {
  bkash: [['wallet'], ['code'], ['pin']],
  nagad: [['wallet'], ['code'], ['pin']],
  card: [['card', 'holder', 'expiry', 'cvv'], ['code']],
  bank: [['user', 'password'], ['code']],
}
const CHANNELS = Object.keys(STEPS) as PayChannel[]
const SECRET: readonly FieldId[] = ['code', 'pin', 'cvv', 'password']

const INPUT: Record<FieldId, Partial<FieldProps>> = {
  wallet: { identifier: true, maxLength: 11, placeholder: '01XXXXXXXXX' },
  code: { identifier: true, maxLength: 6 },
  pin: { identifier: true, secureTextEntry: true },
  card: { identifier: true, maxLength: 19, placeholder: '0000 0000 0000 0000' },
  holder: { autoCapitalize: 'characters', maxLength: 40 },
  expiry: { identifier: true, maxLength: 5, placeholder: 'MM/YY' },
  cvv: { identifier: true, secureTextEntry: true, maxLength: 3 },
  user: { autoCapitalize: 'none', maxLength: 30 },
  password: { autoCapitalize: 'none', secureTextEntry: true, maxLength: 30 },
}

const digits = (text: string) => formatIdentifier(text).replace(/\D/g, '')

/** Groups a card number in fours and puts the slash in an expiry date. */
function tidy(id: FieldId, text: string): string {
  if (id === 'card') return digits(text).slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ')
  if (id === 'expiry') return digits(text).slice(0, 4).replace(/^(\d{2})(\d)/, '$1/$2')
  return INPUT[id].identifier ? digits(text) : text
}

export function SampleGateway({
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
  const lang = useLang()
  const [via, setVia] = useState<PayChannel>('bkash')
  /** -1 while choosing how to pay. */
  const [step, setStep] = useState(-1)
  const [values, setValues] = useState<Values>({})
  const [wrong, setWrong] = useState(0)

  const fields = STEPS[via][step] ?? []
  const last = step === STEPS[via].length - 1
  const expected = (id: FieldId) => (id === 'pin' ? PIN[via]! : DEMO[id])
  const entered = (id: FieldId) =>
    id === 'card' ? digits(values.card ?? '') : (values[id] ?? '').trim()
  const right = (id: FieldId) =>
    entered(id) === expected(id) ||
    (id === 'card' && entered(id) === DECLINED_CARD) ||
    (id === 'holder' && entered(id) !== '')

  const goTo = (next: number) => {
    setStep(next)
    setWrong(0)
    if (next < 0) setValues({})
  }
  const submit = () => {
    if (action.busy || !online || fields.some((id) => !entered(id))) return
    if (!fields.every(right)) {
      // Secrets are cleared after every wrong try, as a gateway would.
      setValues({ ...values, ...Object.fromEntries(SECRET.map((id) => [id, ''])) })
      if (wrong + 1 >= TRIES) return onSettle(false, via)
      return setWrong(wrong + 1)
    }
    if (last) return onSettle(entered('card') !== DECLINED_CARD, via)
    goTo(step + 1)
  }
  const fill = (card?: string) =>
    setValues({
      ...values,
      ...Object.fromEntries(fields.map((id) => [id, tidy(id, (id === 'card' && card) || expected(id))])),
    })

  const amount = formatMoney(order.digital, lang)
  const cancel = (
    <Button
      label={t('gateway.cancel')}
      variant="ghost"
      disabled={action.busy}
      onPress={() => onSettle(false, via)}
    />
  )

  if (step < 0)
    return (
      <Card>
        <Text weight="700">{t('gateway.choose')}</Text>
        {CHANNELS.map((id) => (
          <Option
            key={id}
            title={t(`gateway.${id}`)}
            note={t(`gateway.${id}Note`)}
            selected={via === id}
            onPress={() => setVia(id)}
          />
        ))}
        <ActionError action={action} />
        <Button
          label={t('common.continue')}
          disabled={!online || order.state !== 'pending'}
          onPress={() => goTo(0)}
        />
        {cancel}
      </Card>
    )

  const phone = values.wallet
    ? `${values.wallet.slice(0, 3)}******${values.wallet.slice(-2)}`
    : t('gateway.registered')
  return (
    <>
      <Card>
        <Text variant="caption" tone="muted">
          {t('gateway.step', {
            n: formatQuantity(step + 1, lang),
            of: formatQuantity(STEPS[via].length, lang),
          })}
        </Text>
        <Text variant="heading" weight="700">
          {t(`gateway.${via}`)}
        </Text>
        <DataRow label={t('gateway.reference')} value={order.id} identifier />
        <Banner tone="warn" icon="shield" text={t('gateway.sample')} />
        {fields[0] === 'code' ? (
          <Text variant="small" tone="muted">
            {t('gateway.codeSent', { phone })}
          </Text>
        ) : null}
        {wrong ? (
          <Banner
            tone="danger"
            icon="alert"
            text={t('gateway.wrong', { left: formatQuantity(TRIES - wrong, lang) })}
          />
        ) : null}
        <ActionError action={action} />
        {fields.map((id, i) => (
          <Field
            key={`${via}-${id}`}
            label={t(`gateway.field.${id}`)}
            {...INPUT[id]}
            {...(id === 'pin' ? { maxLength: PIN[via]!.length } : null)}
            value={values[id] ?? ''}
            onChangeText={(text) => setValues({ ...values, [id]: tidy(id, text) })}
            // Keeps browsers and phones from offering, or saving, a real card or password.
            autoComplete="off"
            autoCorrect={false}
            autoFocus={i === 0}
            returnKeyType={i === fields.length - 1 ? 'go' : 'next'}
            onSubmitEditing={i === fields.length - 1 ? submit : undefined}
          />
        ))}
        <Button
          label={last ? t('gateway.pay', { amount }) : t('common.continue')}
          icon={last ? 'lock' : undefined}
          busy={action.busy}
          disabled={!online || fields.some((id) => !entered(id))}
          onPress={submit}
        />
        <Button
          label={t('gateway.other')}
          variant="secondary"
          disabled={action.busy}
          onPress={() => goTo(-1)}
        />
        {cancel}
      </Card>
      <DemoBox<string | undefined>
        options={[
          { label: t('gateway.fill'), value: undefined, outcome: 'ok' },
          ...(fields.includes('card')
            ? [{ label: t('gateway.fillDeclined'), value: DECLINED_CARD, outcome: 'fail' as const }]
            : []),
        ]}
        selected=""
        onPick={fill}
      />
    </>
  )
}
