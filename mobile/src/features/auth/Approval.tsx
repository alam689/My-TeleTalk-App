import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../../api'
import { ActionError, DemoBox, Sheet } from '../../components/controls'
import { Button, Field } from '../../components/ui'
import { useAction } from '../../lib/useLive'

/** Resolves true once the PIN is right, false if the customer gives up. */
type Approve = () => Promise<boolean>
const ApprovalContext = createContext<Approve | null>(null)

/**
 * The PIN sheet, once for the whole app. A screen awaits `approve()` before it
 * moves money or opens call details (BAL-08, HIS-06).
 */
export function ApprovalProvider({
  children,
  onForgot,
}: {
  children: ReactNode
  onForgot: () => void
}) {
  const { t } = useTranslation()
  const action = useAction()
  const [open, setOpen] = useState(false)
  const [pin, setPin] = useState('')
  const settle = useRef<((ok: boolean) => void) | null>(null)

  const approve = useCallback<Approve>(
    () =>
      new Promise((resolve) => {
        settle.current?.(false)
        settle.current = resolve
        setPin('')
        setOpen(true)
      }),
    [],
  )
  const finish = (ok: boolean) => {
    setOpen(false)
    action.setError(null)
    settle.current?.(ok)
    settle.current = null
  }
  const submit = () =>
    void action.run(async () => {
      try {
        await api.verifyPin(pin)
      } catch (err) {
        setPin('')
        throw err
      }
      finish(true)
    })
  const blocked = action.error?.key === 'error.pinBlocked'

  return (
    <ApprovalContext.Provider value={approve}>
      {children}
      <Sheet visible={open} title={t('pin.title')} onClose={() => finish(false)}>
        <ActionError action={action} />
        {blocked ? null : (
          <>
            <Field
              label={t('pin.label')}
              value={pin}
              onChangeText={setPin}
              identifier
              secureTextEntry
              maxLength={4}
              autoFocus
              onSubmitEditing={submit}
            />
            <Button
              label={t('common.confirm')}
              onPress={submit}
              busy={action.busy}
              disabled={pin.length < 4}
            />
          </>
        )}
        <Button
          label={t('pin.forgot')}
          variant={blocked ? 'primary' : 'ghost'}
          onPress={() => {
            finish(false)
            onForgot()
          }}
        />
        {blocked ? null : (
          <DemoBox
            options={[
              { label: '1234', value: '1234', outcome: 'ok' },
              { label: '0000', value: '0000', outcome: 'fail' },
            ]}
            onPick={setPin}
          />
        )}
      </Sheet>
    </ApprovalContext.Provider>
  )
}

export function useApproval(): Approve {
  const value = useContext(ApprovalContext)
  if (!value) throw new Error('useApproval must be used inside ApprovalProvider')
  return value
}
