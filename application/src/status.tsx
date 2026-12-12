// How much of a group read: a gray or shimmering gold outline for one person's day, and a pie for
// the share of a group that read on a day.
import { useEffect, useState } from 'react';
import { Animated, Easing, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from './ui.tsx';

// One sweep, shared, so every gold outline on screen shimmers in step. It runs while any is shown.
const sweep = new Animated.Value(0);
let shown = 0;
let loop: Animated.CompositeAnimation | null = null;

function useSweep(): Animated.Value {
  useEffect(() => {
    shown += 1;
    if (shown === 1) {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(sweep, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.delay(1400),
        ]),
      );
      loop.start();
    }
    return () => {
      shown -= 1;
      if (shown === 0) {
        loop?.stop();
        loop = null;
        sweep.setValue(0);
      }
    };
  }, []);
  return sweep;
}

/** A soft band of light that passes along the outline, behind what the outline holds. */
function Glint({ width, height }: { width: number; height: number }) {
  const value = useSweep();
  const vertical = height > width;
  const long = vertical ? height : width;
  const short = vertical ? width : height;
  const band = Math.max(10, long * 0.3);
  const travel = value.interpolate({ inputRange: [0, 1], outputRange: [-band * 2, long + band] });
  return (
    <Animated.View
      style={[
        { position: 'absolute', pointerEvents: 'none', flexDirection: vertical ? 'column' : 'row' },
        vertical ? { left: -short, top: 0, width: short * 3, height: band } : { top: -short, left: 0, width: band, height: short * 3 },
        { transform: [vertical ? { translateY: travel } : { translateX: travel }, { rotate: '25deg' }] },
      ]}
    >
      <View style={{ flex: 3, backgroundColor: 'rgba(255,255,255,0.35)' }} />
      <View style={{ flex: 4, backgroundColor: 'rgba(255,255,255,0.75)' }} />
      <View style={{ flex: 3, backgroundColor: 'rgba(255,255,255,0.35)' }} />
    </Animated.View>
  );
}

/**
 * An outline showing whether someone has done their QT today: gray until they have, then gold
 * with a slow shimmer. `gap` leaves a ring of `gapColor` between the outline and what it holds.
 */
export function StatusOutline({ done, radius, width = 2, gap = 0, gapColor, style, children }: {
  done: boolean;
  radius: number;
  width?: number;
  gap?: number;
  gapColor?: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const { palette } = useTheme();
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  return (
    <View
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setBox((b) => (b && b.width === w && b.height === h ? b : { width: w, height: h }));
      }}
      style={[{ padding: width, borderRadius: radius, overflow: 'hidden', backgroundColor: done ? palette.lamp : palette.inkFaint }, style]}
    >
      {done && box ? <Glint width={box.width} height={box.height} /> : null}
      {gap ? <View style={{ padding: gap, borderRadius: radius - width, backgroundColor: gapColor ?? palette.paper }}>{children}</View> : children}
    </View>
  );
}

/** One half of a pie: a half disc turned `degrees` clockwise, seen through the `side` half. */
function Half({ side, degrees, size, color }: { side: 'right' | 'left'; degrees: number; size: number; color: string }) {
  const half = size / 2;
  return (
    <View style={{ position: 'absolute', top: 0, left: side === 'right' ? half : 0, width: half, height: size, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', top: 0, left: side === 'right' ? -half : 0, width: size, height: size, transform: [{ rotate: `${degrees}deg` }] }}>
        <View style={{ position: 'absolute', top: 0, left: side === 'right' ? 0 : half, width: half, height: size, backgroundColor: color }} />
      </View>
    </View>
  );
}

/** A day as a small pie: the share of the group that read, in gold from the top. Everyone: solid gold. */
export function Pie({ share, size, children }: { share: number; size: number; children?: React.ReactNode }) {
  const { palette } = useTheme();
  const s = Math.min(1, Math.max(0, share));
  const degrees = s * 360;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        backgroundColor: s >= 1 ? palette.lamp : palette.cardAlt,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {s > 0 && s <= 0.5 ? <Half side="right" degrees={degrees} size={size} color={palette.lamp} /> : null}
      {s > 0.5 && s < 1 ? (
        <>
          {/* Past half, the right half is whole. It reaches a hair past the middle so no seam shows. */}
          <View style={{ position: 'absolute', top: 0, left: size / 2 - 0.5, width: size / 2 + 0.5, height: size, backgroundColor: palette.lamp }} />
          <Half side="left" degrees={degrees - 180} size={size} color={palette.lamp} />
        </>
      ) : null}
      {children}
    </View>
  );
}
