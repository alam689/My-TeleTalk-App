import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ActionError, DemoBox, useLang } from '../../components/controls'
import { Button, Field, Text } from '../../components/ui'
import { api } from '../../api'
import { OTP } from '../../api/rules'
import type { OtpPurpose } from '../../api/types'
import { formatIdentifier, formatQuantity } from '../../i18n/format'
import { useAction } from '../../lib/useLive'

/** The code step, wherever a code is asked for. The caller has sent the first one. */
export function OtpForm({
  msisdn,
  purpose,
  submitLabel,
  onCode,
}: {
  msisdn: string
  purpose: OtpPurpose
  submitLabel: string
  onCode: (code: string) => Promise<void>
}) {
  const { t } = useTranslation()
  const lang = useLang()
  const action = useAction()
  const [code, setCode] = useState('')
  const [wait, setWait] = useState<number>(OTP.resendSeconds)

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const submit = () =>
    void action.run(async () => {
      try {
        await onCode(formatIdentifier(code))
      } catch (err) {
        setCode('')
        throw err
      }
    })
  const resend = () =>
    void action.run(async () => {
      await api.requestOtp(msisdn, purpose)
      setWait(OTP.resendSeconds)
    })

  return (
    <>
      <Text variant="small" tone="muted">
        {t('otp.sentTo')}{' '}
        <Text variant="small" identifier weight="600">
          {msisdn}
        </Text>
      </Text>
      <ActionError action={action} />
      <Field
        label={t('otp.label')}
        help={t('otp.help')}
        value={code}
        onChangeText={setCode}
        identifier
        maxLength={6}
        autoFocus
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button
        label={submitLabel}
        onPress={submit}
        busy={action.busy}
        disabled={formatIdentifier(code).length < 6}
      />
      <Button
        label={
          wait > 0 ? t('otp.resendIn', { seconds: formatQuantity(wait, lang) }) : t('otp.resend')
        }
        onPress={resend}
        disabled={wait > 0 || action.busy}
        variant="ghost"
      />
      <DemoBox
        options={[
          { label: '123456', value: '123456', outcome: 'ok' },
          { label: '000000', value: '000000', outcome: 'fail' },
        ]}
        onPick={setCode}
      />
    </>
  )
}
