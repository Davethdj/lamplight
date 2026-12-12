// A dark green glass sheet that slides up over a page: who read on a day, and all your groups.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Modal,
  Pressable,
  type GestureResponderEvent,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { onGlass, space } from './theme.ts';
import { PaletteScope, T, styles } from './ui.tsx';

const TINT = 'rgba(10, 54, 35, 0.85)';
/** Behind the sheet where Liquid Glass isn't available. */
const SOLID = 'rgba(14, 52, 35, 0.96)';
const EDGE = 'rgba(255, 255, 255, 0.22)';
const SCRIM = 'rgba(0, 0, 0, 0.35)';

const OPEN_MS = 350;
const CLOSE_MS = 300;
const ease = Easing.out(Easing.cubic);

const CORNER = 34;
export const SHEET_INSET = 10;
/** A swipe down this far, or this fast (points per ms), closes the sheet. */
const SWIPE_DISTANCE = 90;
const SWIPE_SPEED = 0.9;
/** How far a finger moves down before a drag that began on a row becomes a swipe. */
const SWIPE_SLOP = 8;

/**
 * Shows while `openKey` is set and slides up again whenever it changes. Tapping outside or
 * swiping down slides it away, then calls `onClose`, which should clear `openKey`.
 */
export function GlassSheet({ openKey, onClose, title, trailing, blur, loading, maxHeight, onEndReached, contentStyle, children }: {
  openKey: unknown;
  onClose: () => void;
  title: string;
  /** At the right of the title. */
  trailing?: React.ReactNode;
  /** Blurs the page behind as well as dimming it. */
  blur?: boolean;
  /** Shows a spinner in place of the contents. */
  loading?: boolean;
  /** Tallest the sheet grows before its contents scroll; three quarters of the screen at most. */
  maxHeight?: number;
  /** Called as the contents scroll near their end. */
  onEndReached?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [scrolls, setScrolls] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));
  const [drag] = useState(() => new Animated.Value(0));
  const closing = useRef(false);
  // The current swipe: where it started, and the last point and its speed.
  const swipe = useRef({ y: 0, lastY: 0, lastT: 0, speed: 0 });
  // How far the contents are scrolled; a swipe down while scrolled scrolls them instead.
  const scrolled = useRef(0);
  const open = openKey !== null && openKey !== undefined;
  const tallest = Math.min(maxHeight ?? Infinity, height * 0.75);

  useEffect(() => {
    if (!open) return;
    closing.current = false;
    scrolled.current = 0;
    drag.setValue(0);
    progress.setValue(0);
    Animated.timing(progress, { toValue: 1, duration: OPEN_MS, easing: ease, useNativeDriver: true }).start();
  }, [open, openKey, progress, drag]);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(progress, { toValue: 0, duration: CLOSE_MS, easing: ease, useNativeDriver: true }).start(() => onClose());
  }, [progress, onClose]);

  // Swiping down: the sheet takes every touch that starts on it, because a claim made on the
  // first move never reached it inside the Modal, and takes a drag that began on a row once it
  // heads down. It follows the finger and closes past SWIPE_DISTANCE or SWIPE_SPEED, else
  // settles back.
  const settle = () => Animated.timing(drag, { toValue: 0, duration: 200, easing: ease, useNativeDriver: true }).start();
  const startSwipe = (e: GestureResponderEvent) => {
    const { pageY, timestamp } = e.nativeEvent;
    swipe.current = { y: pageY, lastY: pageY, lastT: timestamp, speed: 0 };
  };
  const notePress = (e: GestureResponderEvent) => {
    startSwipe(e);
    return false;
  };
  const headsDown = (e: GestureResponderEvent) => scrolled.current <= 0 && e.nativeEvent.pageY - swipe.current.y > SWIPE_SLOP;
  const moveSwipe = (e: GestureResponderEvent) => {
    if (scrolled.current > 0) return;
    const { pageY, timestamp } = e.nativeEvent;
    const s = swipe.current;
    if (timestamp > s.lastT) s.speed = (pageY - s.lastY) / (timestamp - s.lastT);
    s.lastY = pageY;
    s.lastT = timestamp;
    drag.setValue(Math.max(0, pageY - s.y));
  };
  const endSwipe = (e: GestureResponderEvent) => {
    if (scrolled.current > 0) return settle();
    const dy = e.nativeEvent.pageY - swipe.current.y;
    if (dy > SWIPE_DISTANCE || swipe.current.speed > SWIPE_SPEED) close();
    else settle();
  };

  const glass = isLiquidGlassAvailable();
  const bottom = Math.max(insets.bottom - SHEET_INSET, 0);

  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={close}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: progress }]}>
        {blur && glass ? <GlassView glassEffectStyle="regular" colorScheme="dark" style={StyleSheet.absoluteFill} /> : null}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: SCRIM }]} />
        <Pressable accessibilityLabel="Close" style={StyleSheet.absoluteFill} onPress={close} />
      </Animated.View>

      <Animated.View
        onStartShouldSetResponder={() => true}
        onStartShouldSetResponderCapture={notePress}
        onMoveShouldSetResponderCapture={headsDown}
        onResponderGrant={(e) => {
          if (!headsDown(e)) startSwipe(e);
        }}
        onResponderMove={moveSwipe}
        onResponderRelease={endSwipe}
        onResponderTerminate={settle}
        style={{
          position: 'absolute',
          left: SHEET_INSET,
          right: SHEET_INSET,
          bottom: SHEET_INSET,
          maxHeight: tallest,
          borderRadius: CORNER,
          borderWidth: 1,
          borderColor: EDGE,
          overflow: 'hidden',
          backgroundColor: glass ? 'transparent' : SOLID,
          transform: [{ translateY: Animated.add(progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }), drag) }],
        }}
      >
        {glass ? (
          <GlassView glassEffectStyle="regular" colorScheme="dark" tintColor={TINT} style={[StyleSheet.absoluteFill, { borderRadius: CORNER }]} />
        ) : null}

        <PaletteScope palette={onGlass}>
          <View style={{ alignSelf: 'center', width: 36, height: 5, borderRadius: 3, marginTop: space.sm, backgroundColor: 'rgba(255,255,255,0.3)' }} />
          <View style={[styles.row, { justifyContent: 'space-between', gap: space.md, paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.sm }]}>
            <T variant="bodyStrong">{title}</T>
            {typeof trailing === 'string' ? <T color="inkSoft">{trailing}</T> : trailing}
          </View>

          {loading ? (
            <ActivityIndicator color={onGlass.ink} style={{ marginVertical: space.xl, marginBottom: bottom + space.xl }} />
          ) : (
            <ScrollView
              scrollEnabled={scrolls}
              bounces={false}
              onContentSizeChange={(_, h) => setScrolls(h > tallest - 90)}
              scrollEventThrottle={100}
              onScroll={(e) => {
                const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
                scrolled.current = contentOffset.y;
                if (onEndReached && contentOffset.y + layoutMeasurement.height > contentSize.height - 200) onEndReached();
              }}
              contentContainerStyle={[{ paddingBottom: bottom + space.lg }, contentStyle]}
            >
              {children}
            </ScrollView>
          )}
        </PaletteScope>
      </Animated.View>
    </Modal>
  );
}
