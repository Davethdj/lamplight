import React, { createContext, useContext } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
  type ScrollViewProps,
  type StyleProp,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { avatarHue, initials } from './domain/groups.ts';
import { dark, light, margin, radius, space, type, type Palette, type TypeVariant } from './theme.ts';

const PaletteOverride = createContext<Palette | null>(null);

/** Draws its contents in `palette`, for a surface with colors of its own, like the glass sheets. */
export function PaletteScope({ palette, children }: { palette: Palette; children: React.ReactNode }) {
  return <PaletteOverride.Provider value={palette}>{children}</PaletteOverride.Provider>;
}

export function useTheme() {
  const scheme = useColorScheme();
  const forced = useContext(PaletteOverride);
  if (forced) return { isDark: true, palette: forced };
  const isDark = scheme === 'dark';
  return { isDark, palette: isDark ? dark : light };
}

/**
 * Translucent glass with a thin light border, `height` tall. Round ends unless `corner` is given.
 * Where Liquid Glass isn't available, a frosted fill stands in.
 */
export function Glass({ height, corner, style, children }: {
  height: number;
  corner?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const { isDark } = useTheme();
  const glass = isLiquidGlassAvailable();
  const round = corner ?? height / 2;
  return (
    <View
      style={[
        {
          height,
          minWidth: height,
          borderRadius: round,
          borderWidth: 1,
          borderColor: isDark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.9)',
          overflow: 'hidden',
          backgroundColor: glass ? 'transparent' : isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.65)',
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      {glass ? <GlassView glassEffectStyle="regular" style={[StyleSheet.absoluteFill, { borderRadius: round }]} /> : null}
      {children}
    </View>
  );
}

type TProps = TextProps & { variant?: TypeVariant; color?: keyof Palette; align?: TextStyle['textAlign'] };

export function T({ variant = 'body', color = 'ink', align, style, ...rest }: TProps) {
  const { palette } = useTheme();
  return <Text {...rest} style={[type[variant] as TextStyle, { color: palette[color], textAlign: align }, style]} />;
}

export function Screen({
  children,
  scroll = true,
  padTop = true,
  contentStyle,
  scrollY,
  ...rest
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padTop?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  /** Follows how far the page is scrolled, for content that fades or moves as you scroll. */
  scrollY?: Animated.Value;
} & ScrollViewProps) {
  const { palette } = useTheme();
  const insets = useSafeAreaInsets();
  const pad = { paddingTop: padTop ? insets.top + space.md : space.md, paddingBottom: insets.bottom + 96, paddingHorizontal: margin };
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: palette.paper }, pad, contentStyle]}>{children}</View>;
  if (scrollY) {
    return (
      <Animated.ScrollView
        contentInsetAdjustmentBehavior={padTop ? 'never' : 'automatic'}
        style={{ flex: 1, backgroundColor: palette.paper }}
        contentContainerStyle={[pad, contentStyle]}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        {...rest}
      >
        {children}
      </Animated.ScrollView>
    );
  }
  return (
    <ScrollView
      contentInsetAdjustmentBehavior={padTop ? 'never' : 'automatic'}
      style={{ flex: 1, backgroundColor: palette.paper }}
      contentContainerStyle={[pad, contentStyle]}
      keyboardShouldPersistTaps="handled"
      {...rest}
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, onPress, accessibilityLabel }: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const { palette } = useTheme();
  const base = [styles.card, { backgroundColor: palette.card, borderColor: palette.divider }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [base, pressed && { opacity: 0.85 }]}
    >
      {children}
    </Pressable>
  );
}

export function Icon({ name, size = 20, color = 'ink' }: { name: SymbolViewProps['name']; size?: number; color?: keyof Palette }) {
  const { palette } = useTheme();
  return <SymbolView name={name} size={size} tintColor={palette[color]} resizeMode="scaleAspectFit" style={{ width: size, height: size }} />;
}

type ButtonKind = 'primary' | 'secondary' | 'quiet' | 'danger';

export function Button({
  label,
  onPress,
  kind = 'primary',
  icon,
  busy,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  icon?: SymbolViewProps['name'];
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { palette } = useTheme();
  const fill = kind === 'primary' ? palette.lamp : kind === 'secondary' ? palette.cardAlt : 'transparent';
  const text: keyof Palette = kind === 'primary' ? 'onLamp' : kind === 'danger' ? 'danger' : kind === 'quiet' ? 'lampText' : 'ink';
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: fill, opacity: off ? 0.5 : pressed ? 0.8 : 1 },
        kind === 'quiet' || kind === 'danger' ? styles.buttonQuiet : null,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={palette[text]} />
      ) : (
        <View style={styles.row}>
          {icon ? <Icon name={icon} size={18} color={text} /> : null}
          <T variant="bodyStrong" color={text} style={icon ? { marginLeft: space.sm } : null}>
            {label}
          </T>
        </View>
      )}
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label?: string }) {
  const { palette } = useTheme();
  const { label, style, ...rest } = props;
  return (
    <View style={{ marginTop: space.md }}>
      {label ? <T variant="label" color="inkSoft" style={{ marginBottom: space.xs }}>{label}</T> : null}
      <TextInput
        placeholderTextColor={palette.inkFaint}
        {...rest}
        style={[styles.field, { backgroundColor: palette.card, color: palette.ink, borderColor: palette.divider }, style]}
      />
    </View>
  );
}

export function Avatar({ uid, name, size = 36, done, photo }: { uid: string; name: string; size?: number; done?: boolean; photo?: string | null }) {
  const { palette, isDark } = useTheme();
  const hue = avatarHue(uid);
  const label = done === undefined ? name : `${name}, ${done ? 'read today' : 'not yet today'}`;
  const frame = {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: done ? 2.5 : 0,
    borderColor: palette.done,
  };
  if (photo) {
    return (
      <View accessibilityLabel={label} style={[frame, { overflow: 'hidden' }]}>
        <Image source={{ uri: `data:image/jpeg;base64,${photo}` }} style={{ width: '100%', height: '100%' }} />
      </View>
    );
  }
  return (
    <View
      accessibilityLabel={label}
      style={[frame, { backgroundColor: `hsl(${hue}, 45%, ${isDark ? 32 : 82}%)`, alignItems: 'center', justifyContent: 'center' }]}
    >
      <Text style={{ fontSize: size * 0.38, fontWeight: '700', color: `hsl(${hue}, 40%, ${isDark ? 88 : 24}%)` }}>{initials(name)}</Text>
    </View>
  );
}

/** A list row: leading view, title and subtitle, trailing view. */
export function Row({ leading, title, subtitle, trailing, onPress, accessibilityLabel }: {
  leading?: React.ReactNode;
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const body = (
    <View style={[styles.row, { gap: space.md, paddingVertical: space.sm }]}>
      {leading}
      <View style={{ flex: 1 }}>
        <T variant="bodyStrong" numberOfLines={1}>{title}</T>
        {subtitle ? <T variant="caption" color="inkSoft" numberOfLines={2}>{subtitle}</T> : null}
      </View>
      {trailing}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} onPress={onPress} style={({ pressed }) => pressed && { opacity: 0.7 }}>
      {body}
    </Pressable>
  );
}

/** A row of choices, one selected. */
export function Segmented<V extends string>({ value, options, onChange }: {
  value: V;
  options: readonly { value: V; label: string }[];
  onChange: (v: V) => void;
}) {
  const { palette } = useTheme();
  return (
    <View style={[styles.row, { backgroundColor: palette.cardAlt, borderRadius: radius.pill, padding: 3, marginTop: space.md }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => {
              Haptics.selectionAsync().catch(() => undefined);
              onChange(o.value);
            }}
            style={{ flex: 1, paddingVertical: 8, borderRadius: radius.pill, alignItems: 'center', backgroundColor: on ? palette.card : 'transparent' }}
          >
            <T variant="caption" color={on ? 'ink' : 'inkSoft'} style={{ fontWeight: '700' }}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Photo({ base64, height = 220 }: { base64: string; height?: number }) {
  return (
    <Image
      accessibilityLabel="Check-in photo"
      source={{ uri: `data:image/jpeg;base64,${base64}` }}
      style={{ width: '100%', height, borderRadius: radius.md }}
      resizeMode="cover"
    />
  );
}

/** A check-in's photos: one fills the width; two or three sit side by side. */
export function Photos({ photos, height = 220 }: { photos: readonly string[]; height?: number }) {
  if (photos.length === 0) return null;
  if (photos.length === 1) return <Photo base64={photos[0]} height={height} />;
  return (
    <View style={{ flexDirection: 'row', gap: space.xs }}>
      {photos.map((p, i) => (
        <View key={i} style={{ flex: 1 }}>
          <Photo base64={p} height={Math.round(height * 0.75)} />
        </View>
      ))}
    </View>
  );
}

export function SectionTitle({ children, action, badge }: { children: string; action?: React.ReactNode; badge?: React.ReactNode }) {
  return (
    <View style={[styles.row, { justifyContent: 'space-between', marginTop: space.xl, marginBottom: space.sm }]}>
      <View style={[styles.row, { gap: space.sm }]}>
        <T variant="label" color="inkSoft">{children}</T>
        {badge}
      </View>
      {action}
    </View>
  );
}

/** A card's title, at the top inside the card. */
export function CardTitle({ children }: { children: string }) {
  return <T variant="label" color="inkSoft" style={{ marginBottom: space.md }}>{children}</T>;
}

export function Pill({ label, tone = 'lamp' }: { label: string; tone?: 'lamp' | 'done' | 'soft' }) {
  const { palette } = useTheme();
  const bg = tone === 'lamp' ? palette.lamp : tone === 'done' ? palette.done : palette.cardAlt;
  const fg: keyof Palette = tone === 'soft' ? 'inkSoft' : tone === 'lamp' ? 'onLamp' : 'card';
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
      <T variant="caption" color={fg} style={{ fontWeight: '700' }}>{label}</T>
    </View>
  );
}

export function Empty({ title, body, children }: { title: string; body?: string; children?: React.ReactNode }) {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: space.xl }}>
      <T variant="heading" align="center">{title}</T>
      {body ? <T color="inkSoft" align="center" style={{ marginTop: space.sm }}>{body}</T> : null}
      {children ? <View style={{ marginTop: space.lg, alignSelf: 'stretch' }}>{children}</View> : null}
    </Card>
  );
}

export function Loading() {
  const { palette } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.paper }}>
      <ActivityIndicator color={palette.lamp} />
    </View>
  );
}

export const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  card: { borderRadius: radius.lg, padding: space.lg, borderWidth: StyleSheet.hairlineWidth, marginTop: space.md },
  button: { minHeight: 50, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl },
  buttonQuiet: { minHeight: 40 },
  field: { borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.lg, paddingVertical: 14, fontSize: 17 },
});
