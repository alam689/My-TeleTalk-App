import type { ComponentType } from 'react'
import { Platform, Text as RNText, useWindowDimensions, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  createNavigationContainerRef,
  NavigationContainer,
  type Theme as NavTheme,
} from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { useLang } from '../components/controls'
import { IconButton } from '../components/ui'
import { AccountScreen, LangSwitch } from '../features/account/AccountHome'
import {
  DeleteAccountScreen,
  FavouritesScreen,
  InterestsScreen,
  PrivacyScreen,
  ProfileScreen,
  ResetPinScreen,
  SecurityScreen,
  SettingsScreen,
  ShortcutsScreen,
} from '../features/account/AccountScreens'
import {
  CouponsScreen,
  DevicesScreen,
  DigitalScreen,
  FnfScreen,
  LinkedScreen,
  ReferScreen,
  RewardsScreen,
  SubscriptionsScreen,
} from '../features/account/MemberScreens'
import { ApprovalProvider } from '../features/auth/Approval'
import { useAuth } from '../features/auth/AuthProvider'
import { LoginScreen } from '../features/auth/LoginScreen'
import {
  ComplaintScreen,
  EmergencyNumbersScreen,
  FaqScreen,
  FeedbackScreen,
  NoticesScreen,
  StoresScreen,
  TicketScreen,
  WhatsNewScreen,
} from '../features/help/HelpScreens'
import { HomeScreen } from '../features/home/HomeScreen'
import { SearchScreen, ServicesScreen } from '../features/home/ServicesScreen'
import { OffersScreen } from '../features/offers/OffersScreen'
import { PlanBuilderScreen } from '../features/offers/PlanBuilder'
import { CheckoutScreen } from '../features/pay/CheckoutScreen'
import {
  LoanScreen,
  PayBillScreen,
  RechargeScreen,
  TransferScreen,
} from '../features/pay/MoneyScreens'
import { AutoPayScreen, BillingScreen, MethodsScreen } from '../features/pay/PaymentScreens'
import { GatewayScreen, ResultScreen, TrackScreen } from '../features/pay/OrderScreens'
import {
  BalanceScreen,
  BillsScreen,
  PackagesScreen,
  PurchasesScreen,
  UsageDetailScreen,
  UsageScreen,
} from '../features/usage/UsageScreens'
import { applyLang } from '../i18n'
import { useTheme } from '../theme/ThemeProvider'
import { TabBar } from './TabBar'

/**
 * Four tabs and a stack. A tab is somewhere you return to; everything else is
 * somewhere you go, finish and leave, so it gets the stack's back button.
 */

const Tabs = createBottomTabNavigator()
const Stack = createNativeStackNavigator()
const root = createNavigationContainerRef<Record<string, object | undefined>>()

/**
 * Web only: gives each screen a browser history entry, so the browser's Back
 * button goes back a screen instead of leaving the app. The address stays the
 * same, because an order or a usage range cannot be reopened from a link.
 */
const webHistory =
  Platform.OS === 'web'
    ? {
        prefixes: [],
        getStateFromPath: () => undefined,
        getPathFromState: () => window.location.pathname + window.location.search,
      }
    : undefined

function HeaderControls() {
  const { t } = useTranslation()
  const lang = useLang()
  const { theme, toggle, space } = useTheme()
  return (
    <View style={{ flexDirection: 'row', gap: space.s1 }}>
      <IconButton
        name="globe"
        label={`${t('lang.label')}: ${t('lang.switchTo')}`}
        onPress={() => void applyLang(lang === 'bn' ? 'en' : 'bn')}
      />
      <IconButton
        name={theme === 'dark' ? 'sun' : 'moon'}
        label={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
        onPress={toggle}
      />
    </View>
  )
}

/**
 * Web only. React Navigation's web header leaves room for one button on the
 * right and we have two, so a long Bangla title would run underneath them.
 */
function WebHeaderTitle({ children }: { children: string }) {
  const { colors, space, tapMin } = useTheme()
  const { width } = useWindowDimensions()
  const room = Math.min(width, 430) - 56 - (tapMin * 2 + space.s1) - space.s2
  return (
    <RNText
      role="heading"
      aria-level="1"
      numberOfLines={2}
      style={{ maxWidth: room, color: colors.ink, fontSize: 18, lineHeight: 24, fontWeight: '600' }}
    >
      {children}
    </RNText>
  )
}

function MainTabs() {
  const { t } = useTranslation()
  const { colors } = useTheme()
  return (
    <Tabs.Navigator
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.ink,
        headerRight: () => <HeaderControls />,
      }}
    >
      <Tabs.Screen name="Home" component={HomeScreen} options={{ title: t('nav.home'), headerShown: false }} />
      <Tabs.Screen name="Offers" component={OffersScreen} options={{ title: t('nav.offers') }} />
      <Tabs.Screen name="Services" component={ServicesScreen} options={{ title: t('nav.services') }} />
      <Tabs.Screen name="Account" component={AccountScreen} options={{
          title: t('nav.account'),
          headerTitle: t('account.title'),
          headerRight: () => <LangSwitch />,
        }} />
    </Tabs.Navigator>
  )
}

type Pushed = { name: string; component: ComponentType<any>; title: string }

/** Open to everyone, guests included (AUTH-08). */
const OPEN: Pushed[] = [
  { name: 'Checkout', component: CheckoutScreen, title: 'title.checkout' },
  { name: 'Teleplan', component: PlanBuilderScreen, title: 'item.teleplan' },
  { name: 'Recharge', component: RechargeScreen, title: 'item.recharge' },
  { name: 'Gateway', component: GatewayScreen, title: 'title.gateway' },
  { name: 'Result', component: ResultScreen, title: 'title.result' },
  { name: 'Search', component: SearchScreen, title: 'item.search' },
  { name: 'WhatsNew', component: WhatsNewScreen, title: 'item.whatsNew' },
  { name: 'Shortcuts', component: ShortcutsScreen, title: 'title.shortcuts' },
  { name: 'Settings', component: SettingsScreen, title: 'account.Settings' },
  { name: 'Stores', component: StoresScreen, title: 'item.stores' },
  { name: 'Faq', component: FaqScreen, title: 'item.faq' },
  { name: 'EmergencyNumbers', component: EmergencyNumbersScreen, title: 'item.emergencyNumbers' },
]

/** These read a session, so they do not exist without one. */
const SIGNED_IN: Pushed[] = [
  { name: 'Balance', component: BalanceScreen, title: 'item.balance' },
  { name: 'Packages', component: PackagesScreen, title: 'balance.change' },
  { name: 'PayBill', component: PayBillScreen, title: 'item.payBill' },
  { name: 'Transfer', component: TransferScreen, title: 'item.transfer' },
  { name: 'Loan', component: LoanScreen, title: 'item.loan' },
  { name: 'Usage', component: UsageScreen, title: 'item.usage' },
  { name: 'UsageDetail', component: UsageDetailScreen, title: 'item.usage' },
  { name: 'Purchases', component: PurchasesScreen, title: 'item.purchases' },
  { name: 'Bills', component: BillsScreen, title: 'item.bills' },
  { name: 'Notices', component: NoticesScreen, title: 'title.notices' },
  { name: 'Complaint', component: ComplaintScreen, title: 'item.complaint' },
  { name: 'Ticket', component: TicketScreen, title: 'item.complaint' },
  { name: 'Feedback', component: FeedbackScreen, title: 'item.feedback' },
  { name: 'Favourites', component: FavouritesScreen, title: 'account.Favourites' },
  { name: 'Billing', component: BillingScreen, title: 'account.Billing' },
  { name: 'Methods', component: MethodsScreen, title: 'account.Methods' },
  { name: 'AutoPay', component: AutoPayScreen, title: 'account.AutoPay' },
  { name: 'Fnf', component: FnfScreen, title: 'account.Fnf' },
  { name: 'Refer', component: ReferScreen, title: 'account.Refer' },
  { name: 'Subscriptions', component: SubscriptionsScreen, title: 'account.Subscriptions' },
  { name: 'Digital', component: DigitalScreen, title: 'account.Digital' },
  { name: 'Coupons', component: CouponsScreen, title: 'account.Coupons' },
  { name: 'Devices', component: DevicesScreen, title: 'account.Devices' },
  { name: 'Linked', component: LinkedScreen, title: 'title.linked' },
  { name: 'Rewards', component: RewardsScreen, title: 'title.rewards' },
  { name: 'Profile', component: ProfileScreen, title: 'account.Profile' },
  { name: 'Interests', component: InterestsScreen, title: 'account.Interests' },
  { name: 'Security', component: SecurityScreen, title: 'account.Security' },
  { name: 'ResetPin', component: ResetPinScreen, title: 'pin.forgot' },
  { name: 'Privacy', component: PrivacyScreen, title: 'account.Privacy' },
  { name: 'DeleteAccount', component: DeleteAccountScreen, title: 'account.DeleteAccount' },
]

const GUEST: Pushed[] = [{ name: 'Track', component: TrackScreen, title: 'item.track' }]

export function RootNavigator() {
  const { t } = useTranslation()
  const { colors, theme } = useTheme()
  const { status } = useAuth()

  // Derived from our palette, or every push flashes white in the dark theme.
  const navTheme: NavTheme = {
    dark: theme === 'dark',
    colors: {
      primary: colors.brand,
      background: colors.paper,
      card: colors.surface,
      text: colors.ink,
      border: colors.ruleSoft,
      notification: colors.danger,
    },
    fonts: {
      regular: { fontFamily: 'System', fontWeight: '400' },
      medium: { fontFamily: 'System', fontWeight: '600' },
      bold: { fontFamily: 'System', fontWeight: '700' },
      heavy: { fontFamily: 'System', fontWeight: '800' },
    },
  }
  const signedIn = status === 'authenticated'
  const screens = [...OPEN, ...(signedIn ? SIGNED_IN : GUEST)]

  return (
    <ApprovalProvider onForgot={() => root.isReady() && root.navigate('ResetPin')}>
      <NavigationContainer theme={navTheme} ref={root} linking={webHistory}>
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.ink,
            ...(Platform.OS === 'web'
              ? { headerTitle: (props) => <WebHeaderTitle>{props.children}</WebHeaderTitle> }
              : null),
            headerRight: () => <HeaderControls />,
          }}
        >
          {status === 'anonymous' ? (
            // Its own route name: were it "Login" too, choosing to browse as a
            // guest would leave the navigator standing on a route that still exists.
            <Stack.Screen name="Welcome" component={LoginScreen} options={{ headerShown: false }} />
          ) : (
            <>
              <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
              {screens.map((s) => (
                <Stack.Screen key={s.name} name={s.name} component={s.component} options={{ title: t(s.title) }} />
              ))}
            </>
          )}
          {/* Last, so a guest who signs in drops back onto the screen that asked. */}
          {status !== 'guest' ? null : (
            <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </ApprovalProvider>
  )
}
