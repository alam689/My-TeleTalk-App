import { useEffect, useRef, type ReactNode } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { env } from '../env'
import type { Lang } from '../i18n/format'
import { useIsOnline } from '../lib/net'
import type { Action } from '../lib/useLive'
import { useTheme } from '../theme/ThemeProvider'
import { Icon, type IconName } from './Icon'
import { Banner, Text } from './ui'

export const useLang = () => useTranslation().i18n.language as Lang

/** The named error of the last action, announced. */
export function ActionError({ action }: { action: Action }) {
  const { t } = useTranslation()
  return action.error ? (
    <Banner tone="danger" icon="alert" text={t(action.error.key, action.error.data)} />
  ) : null
}

export function OfflineBanner() {
  const { t } = useTranslation()
  return useIsOnline() ? null : <Banner tone="warn" icon="cloud" text={t('common.offline')} />
}

export interface ChipItem<T> {
  id: T
  label: string
  /** Still tappable, so the reason can be given. */
  blocked?: boolean
}

export function Chips<T extends string | number>({
  items,
  value,
  onChange,
  scroll,
  inset,
}: {
  items: ChipItem<T>[]
  value: T | null
  onChange: (id: T) => void
  /** One row that scrolls sideways, instead of wrapping. */
  scroll?: boolean
  /** The padding of whatever holds the row, so it scrolls edge to edge. */
  inset?: number
}) {
  const { colors, space, radius, tapMin } = useTheme()
  const edge = inset ?? space.s4
  const row = useRef<ScrollView>(null)
  const chipAt = useRef(new Map<T, { x: number; width: number }>())
  const shown = useRef({ x: 0, width: 0 })
  // The choice can be made elsewhere, or be off the end of the row. Bring it
  // in, with a little of its neighbour, but never move a row that shows it.
  const reveal = (id: T, animated: boolean) => {
    const chip = chipAt.current.get(id)
    const { x, width } = shown.current
    if (!chip || !width) return
    if (chip.x < x) row.current?.scrollTo({ x: Math.max(0, chip.x - edge * 3), animated })
    else if (chip.x + chip.width > x + width)
      row.current?.scrollTo({ x: chip.x + chip.width + edge * 3 - width, animated })
  }
  useEffect(() => {
    if (scroll && value !== null) reveal(value, true)
  }, [scroll, value])
  const chips = items.map(({ id, label, blocked }) => {
    const on = id === value
    return (
      <Pressable
        key={id}
        testID={`chip-${id}`}
        onLayout={(e) => {
          const first = !chipAt.current.has(id)
          chipAt.current.set(id, e.nativeEvent.layout)
          if (scroll && first && on) reveal(id, false)
        }}
        onPress={() => onChange(id)}
        accessibilityRole="radio"
        aria-checked={on}
        aria-disabled={blocked}
        accessibilityLabel={label}
        style={{
          minHeight: tapMin,
          justifyContent: 'center',
          paddingHorizontal: space.s4,
          borderRadius: radius.pill,
          borderWidth: 1,
          borderColor: on ? colors.brand : blocked ? colors.rule : colors.ruleControl,
          backgroundColor: on ? colors.brand : blocked ? colors.surface3 : colors.surface,
        }}
      >
        <Text
          variant="small"
          weight="600"
          tone={on ? 'brandInk' : blocked ? 'muted' : 'ink'}
          style={blocked ? { textDecorationLine: 'line-through' } : undefined}
        >
          {label}
        </Text>
      </Pressable>
    )
  })
  if (!scroll)
    return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s2 }}>{chips}</View>
  return (
    <ScrollView
      ref={row}
      onLayout={(e) => {
        const first = !shown.current.width
        shown.current.width = e.nativeEvent.layout.width
        if (first && value !== null) reveal(value, false)
      }}
      onScroll={(e) => void (shown.current.x = e.nativeEvent.contentOffset.x)}
      scrollEventThrottle={32}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0, marginHorizontal: -edge }}
      contentContainerStyle={{ gap: space.s2, paddingHorizontal: edge }}
    >
      {chips}
    </ScrollView>
  )
}

/** One choice of a few, with the consequence spelled out under it. */
export function Option({
  title,
  note,
  selected,
  disabled,
  onPress,
}: {
  title: string
  note?: string
  selected: boolean
  disabled?: boolean
  onPress: () => void
}) {
  const { colors, space, radius } = useTheme()
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      aria-checked={selected}
      aria-disabled={disabled}
      accessibilityLabel={note ? `${title}. ${note}` : title}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.s3,
        minHeight: 56,
        padding: space.s3,
        borderRadius: radius.base,
        borderWidth: 1,
        borderColor: selected ? colors.brand : colors.ruleControl,
        backgroundColor: selected ? colors.brandWash : colors.surface,
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text variant="small" weight="600">
          {title}
        </Text>
        {note ? (
          <Text variant="caption" tone="muted">
            {note}
          </Text>
        ) : null}
      </View>
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 10,
          borderWidth: selected ? 6 : 2,
          borderColor: selected ? colors.brand : colors.ruleControl,
        }}
      />
    </Pressable>
  )
}

export function ToggleRow({
  title,
  note,
  value,
  onChange,
}: {
  title: string
  note?: string
  value: boolean
  onChange: (next: boolean) => void
}) {
  const { colors, space } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s3, minHeight: 44 }}>
      <View style={{ flex: 1 }}>
        <Text variant="small" weight="600">
          {title}
        </Text>
        {note ? (
          <Text variant="caption" tone="muted">
            {note}
          </Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={title}
        trackColor={{ true: colors.brand, false: colors.ruleControl }}
      />
    </View>
  )
}

/** A panel from the bottom of the phone. */
export function Sheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  const { t } = useTranslation()
  const { colors, space, radius } = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(6, 20, 14, 0.55)' }]}
        />
        <View
          style={{
            width: '100%',
            maxWidth: 430,
            maxHeight: '88%',
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            backgroundColor: colors.surface,
          }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              gap: space.s4,
              padding: space.s5,
              paddingBottom: space.s5 + insets.bottom,
            }}
          >
            <Text variant="heading" weight="700">
              {title}
            </Text>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}

export function Bar({ value }: { value: number }) {
  const { colors } = useTheme()
  const width = `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` as const
  return (
    <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surface3 }}>
      <View style={{ height: 8, width, borderRadius: 4, backgroundColor: colors.brand }} />
    </View>
  )
}

export interface DemoOption<T> {
  label: string
  value: T
  outcome: 'ok' | 'fail' | 'later'
}

/**
 * Tap to try a case. Exists only against the mock: with a real API behind the
 * app this renders nothing, whatever the build.
 */
export function DemoBox<T>({
  title,
  options,
  selected,
  onPick,
}: {
  title?: string
  options: DemoOption<T>[]
  selected?: T
  onPick: (value: T) => void
}) {
  const { t } = useTranslation()
  const { colors, space, radius, tapMin } = useTheme()
  if (!env.useMockApi) return null
  const look: Record<DemoOption<T>['outcome'], { icon: IconName; color: string }> = {
    ok: { icon: 'check', color: colors.ok },
    fail: { icon: 'alert', color: colors.danger },
    later: { icon: 'clock', color: colors.warn },
  }
  return (
    <View
      testID="demo"
      style={{
        gap: space.s2,
        padding: space.s3,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.ruleControl,
      }}
    >
      <Text variant="caption" weight="700" tone="soft">
        {title ?? t('demo.title')}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s2 }}>
        {options.map(({ label, value, outcome }) => {
          const on = selected === value
          return (
            <Pressable
              key={label}
              onPress={() => onPick(value)}
              accessibilityRole="button"
              aria-selected={on}
              accessibilityLabel={label}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.s2,
                minHeight: tapMin,
                paddingHorizontal: space.s3,
                borderRadius: radius.base,
                borderWidth: 1,
                borderColor: on ? colors.brand : colors.rule,
                backgroundColor: on ? colors.brandWash : colors.surface,
              }}
            >
              <Icon name={look[outcome].icon} size={16} color={look[outcome].color} />
              <Text variant="caption" weight="600" style={{ flexShrink: 1 }}>
                {label}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}
