import { useEffect, useState, type ReactNode } from 'react'
import { ActivityIndicator, Platform, useWindowDimensions, View } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { I18nextProvider } from 'react-i18next'
import { AuthProvider } from './src/features/auth/AuthProvider'
import { i18n, initI18n } from './src/i18n'
import { hydrateStorage } from './src/lib/storage'
import { RootNavigator } from './src/shell/navigation'
import { ThemeProvider, useTheme } from './src/theme/ThemeProvider'
import { light } from './src/theme/tokens'

/**
 * Boot order matters: storage hydrates first, because the language, the theme
 * and the session are all read from it synchronously during the first render.
 */
export default function App() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    void hydrateStorage()
      .then(initI18n)
      .then(() => setReady(true))
  }, [])

  if (!ready)
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: light.paper }}>
        <ActivityIndicator color={light.brand} />
      </View>
    )

  return (
    <SafeAreaProvider>
      <I18nextProvider i18n={i18n}>
        <ThemeProvider>
          <AuthProvider>
            <ThemedStatusBar />
            <Handset>
              <RootNavigator />
            </Handset>
          </AuthProvider>
        </ThemeProvider>
      </I18nextProvider>
    </SafeAreaProvider>
  )
}

/** Holds the web build to a phone's width on a wide screen. Nothing on a device. */
function Handset({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions()
  const { colors } = useTheme()
  if (Platform.OS !== 'web' || width < 560) return <>{children}</>
  return (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: colors.surface3 }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 430, backgroundColor: colors.paper, overflow: 'hidden' }}>
        {children}
      </View>
    </View>
  )
}

function ThemedStatusBar() {
  const { theme } = useTheme()
  return <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
}
