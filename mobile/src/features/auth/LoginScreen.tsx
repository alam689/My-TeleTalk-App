import { useState } from 'react'
import { KeyboardAvoidingView, Linking, Platform, ScrollView, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { api } from '../../api'
import { isMobile } from '../../api/rules'
import { BrandBand } from '../../components/BrandBand'
import { ActionError, DemoBox, Sheet, useLang } from '../../components/controls'
import { Banner, Button, Card, Field, IconButton, Text } from '../../components/ui'
import { applyLang } from '../../i18n'
import { formatIdentifier } from '../../i18n/format'
import { prefs, PrefKeys } from '../../lib/storage'
import { useAction } from '../../lib/useLive'
import { useNav } from '../../shell/nav'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuth } from './AuthProvider'
import { OtpForm } from './OtpForm'

/**
 * Number, then code. A guest can arrive here from a pack they want to buy: the
 * stack underneath is kept, so signing in lands them back on that pack.
 */
export function LoginScreen() {
  const { t } = useTranslation()
  const lang = useLang()
  const { colors, space, theme, toggle } = useTheme()
  const { status, signIn, browseAsGuest, endedByUnused } = useAuth()
  const nav = useNav()
  const action = useAction()
  const [step, setStep] = useState<'number' | 'code'>('number')
  const [number, setNumber] = useState(() => prefs.get(PrefKeys.lastNumber) ?? '')
  const [legal, setLegal] = useState<'terms' | 'privacy' | null>(null)
  const msisdn = formatIdentifier(number)

  const send = () =>
    void action.run(async () => {
      await api.requestOtp(msisdn, 'signIn')
      prefs.set(PrefKeys.lastNumber, msisdn)
      setStep('code')
    })

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={['bottom']}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={{ paddingBottom: space.s6 }}
          keyboardShouldPersistTaps="handled"
        >
          <BrandBand
            left={
              <IconButton
                name={theme === 'dark' ? 'sun' : 'moon'}
                label={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
                onPress={toggle}
                color={colors.onBrand}
              />
            }
            right={
              <IconButton
                name="globe"
                label={`${t('lang.label')}: ${t('lang.switchTo')}`}
                onPress={() => void applyLang(lang === 'bn' ? 'en' : 'bn')}
                color={colors.onBrand}
              />
            }
          />
          <View
            style={{
              zIndex: 1,
              elevation: 2,
              marginTop: -space.s5,
              paddingHorizontal: space.s3,
              gap: space.s4,
            }}
          >
            <Card>
              <Text variant="heading" weight="700">
                {t(step === 'number' ? 'login.title' : 'login.codeTitle')}
              </Text>
              {endedByUnused && step === 'number' ? (
                <Banner tone="warn" icon="clock" text={t('login.unused')} />
              ) : null}
              {step === 'number' ? (
                <>
                  <ActionError action={action} />
                  <Field
                    label={t('login.number')}
                    help={t('login.numberHelp')}
                    value={number}
                    onChangeText={setNumber}
                    placeholder="015XXXXXXXX"
                    identifier
                    maxLength={11}
                    autoComplete="tel"
                    returnKeyType="next"
                    onSubmitEditing={send}
                  />
                  <Button
                    label={t('login.sendCode')}
                    onPress={send}
                    busy={action.busy}
                    disabled={!isMobile(number)}
                  />
                </>
              ) : (
                <>
                  <OtpForm
                    msisdn={msisdn}
                    purpose="signIn"
                    submitLabel={t('login.signIn')}
                    onCode={async (code) => signIn(await api.signIn(msisdn, code))}
                  />
                  <Button
                    label={t('login.changeNumber')}
                    onPress={() => setStep('number')}
                    variant="ghost"
                  />
                </>
              )}
            </Card>

            {step === 'number' ? (
              <>
                {status === 'guest' ? (
                  <Button label={t('common.cancel')} onPress={nav.goBack} variant="secondary" />
                ) : (
                  <Button
                    label={t('login.guest')}
                    onPress={browseAsGuest}
                    variant="secondary"
                    icon="user"
                  />
                )}
                <DemoBox
                  title={t('demo.numbers')}
                  options={[
                    { label: `${t('type.prepaid')} 01500000001`, value: '01500000001', outcome: 'ok' },
                    { label: `${t('type.postpaid')} 01500000002`, value: '01500000002', outcome: 'ok' },
                    { label: `${t('type.corporate')} 01500000003`, value: '01500000003', outcome: 'ok' },
                    { label: `${t('demo.moved')} 01700000016`, value: '01700000016', outcome: 'ok' },
                    { label: `${t('demo.other')} 01700000099`, value: '01700000099', outcome: 'fail' },
                  ]}
                  selected={msisdn}
                  onPick={(value) => {
                    setNumber(value)
                    action.setError(null)
                  }}
                />
              </>
            ) : (
              <Button
                label={t('login.help')}
                icon="help"
                variant="secondary"
                onPress={() => void Linking.openURL('tel:121').catch(() => undefined)}
              />
            )}
            <View>
              <Text variant="caption" tone="muted" center>
                {t('login.accept')}
              </Text>
              <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
                <Button label={t('login.terms')} variant="ghost" block={false} onPress={() => setLegal('terms')} />
                <Button label={t('login.privacy')} variant="ghost" block={false} onPress={() => setLegal('privacy')} />
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <Sheet visible={legal !== null} title={t(`login.${legal ?? 'terms'}`)} onClose={() => setLegal(null)}>
        <Text>{t('login.legalPending')}</Text>
        <Button label={t('common.close')} onPress={() => setLegal(null)} />
      </Sheet>
    </SafeAreaView>
  )
}
