// How done things are, drawn the same way everywhere: the gold or gray outline, a day as a circle,
// a group's progress bar, faces with their status ring, and the leaf streak.
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { Avatar, Icon, T, styles } from './ui.tsx';
import { futureOpacity, gradients, linearGradient, motion, palette, radius, sizes, space, type Palette } from './theme.ts';

// One shimmer, shared, so every gold outline on screen catches the light together. It runs while
// any is shown.
const sweep = new Animated.Value(0);
let shown = 0;
let loop: Animated.CompositeAnimation | null = null;

function useSweep(): Animated.Value {
  useEffect(() => {
    shown += 1;
    if (shown === 1) {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(sweep, { toValue: 1, duration: motion.shimmer, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.delay(motion.shimmerRest),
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

/** A soft band of light that passes along the gold, under what the outline holds. */
function Shimmer({ width, height }: { width: number; height: number }) {
  const value = useSweep();
  const band = Math.max(12, Math.max(width, height) * 0.35);
  const travel = value.interpolate({ inputRange: [0, 1], outputRange: [-band * 2, width + band] });
  return (
    <Animated.View
      style={{
        position: 'absolute',
        top: -height,
        left: 0,
        width: band,
        height: height * 3,
        pointerEvents: 'none',
        backgroundImage: linearGradient(gradients.shimmer, 90),
        transform: [{ translateX: travel }, { rotate: '20deg' }],
      }}
    />
  );
}

/**
 * An outline around `children`: shimmering gold when `done`, else the status gray. `gap` leaves a
 * ring of the page color between the outline and what it holds. Gold is only ever an outline.
 */
export function StatusRing({ done, corner = radius.round, width = sizes.ring, gap = 0, style, children }: {
  done: boolean;
  corner?: number;
  width?: number;
  gap?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  return (
    <View
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setBox((b) => (b && b.width === w && b.height === h ? b : { width: w, height: h }));
      }}
      style={[
        { padding: width, borderRadius: corner, overflow: 'hidden' },
        done ? { backgroundImage: linearGradient(gradients.gold) } : { backgroundColor: palette.statusGray },
        style,
      ]}
    >
      {done && box ? <Shimmer width={box.width} height={box.height} /> : null}
      {gap ? <View style={{ padding: gap, borderRadius: corner, backgroundColor: palette.background }}>{children}</View> : children}
    </View>
  );
}

/** The leaf and a streak's number. */
export function Streak({ count, size = 'md', label }: { count: number; size?: 'sm' | 'md' | 'lg'; label?: string }) {
  const icon = size === 'sm' ? 14 : size === 'md' ? 18 : 22;
  return (
    <View style={[styles.row, { gap: 3 }]} accessible accessibilityLabel={`${count}-day streak${label ? ` ${label}` : ''}`}>
      <Icon name="leaf.fill" size={icon} color="accent" />
      <T variant={size === 'sm' ? 'captionStrong' : size === 'md' ? 'bodyStrong' : 'heading'}>{count}</T>
    </View>
  );
}

/** A face with its status ring: gold once they've done their QT today, else gray. */
export function StatusAvatar({ uid, name, photo, done, size = 40 }: { uid: string; name: string; photo?: string | null; done: boolean; size?: number }) {
  return (
    <View accessible accessibilityLabel={`${name}, ${done ? 'done today' : 'not yet today'}`}>
      <StatusRing done={done} gap={sizes.ringGap}>
        <Avatar uid={uid} name={name} size={size} photo={photo} />
      </StatusRing>
    </View>
  );
}

/** A group's picture, or its initials. Round, with no status ring. */
export function GroupAvatar({ id, name, photo, size = 44 }: { id: string; name: string; photo?: string | null; size?: number }) {
  return <Avatar uid={id} name={name} size={size} photo={photo} />;
}

/** A plain progress bar: the done part in the completion color over the solid track. */
export function ProgressBar({ share, style }: { share: number; style?: StyleProp<ViewStyle> }) {
  const s = Math.min(1, Math.max(0, share));
  return (
    <View style={[{ height: sizes.bar, borderRadius: radius.bar, backgroundColor: palette.track, overflow: 'hidden' }, style]}>
      <View style={{ width: `${s * 100}%`, height: '100%', borderRadius: radius.bar, backgroundColor: palette.complete }} />
    </View>
  );
}

/**
 * The share of a group done today, as a bar: the done part in the completion color over the solid
 * track. Its outline is gold once you've done your own QT today, else gray. No numbers.
 */
export function GroupProgressBar({ share, mine, style }: { share: number; mine: boolean; style?: StyleProp<ViewStyle> }) {
  const s = Math.min(1, Math.max(0, share));
  return (
    <StatusRing done={mine} corner={radius.bar + sizes.ring + 1.5} width={1.5} style={style}>
      <View style={{ padding: 1.5, borderRadius: radius.bar + 1.5, backgroundColor: palette.background }}>
        <ProgressBar share={s} />
      </View>
    </StatusRing>
  );
}

/** A day number centered on a `size` square whose top left is `left` across from the box it's in. */
function DayLabel({ label, strong, size, left = 0, rotate = 0, color }: {
  label: string;
  strong?: boolean;
  size: number;
  left?: number;
  rotate?: number;
  color: keyof Palette;
}) {
  return (
    <View style={{ position: 'absolute', top: 0, left, width: size, height: size, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: `${rotate}deg` }] }}>
      <T variant={strong ? 'captionStrong' : 'caption'} color={color}>{label}</T>
    </View>
  );
}

/**
 * One half of a slice: a half disc turned `degrees` clockwise, seen through the `side` half. The
 * label inside it is turned back upright and shows only over the done part.
 */
function Half({ side, degrees, size, label }: { side: 'right' | 'left'; degrees: number; size: number; label?: { text: string; strong?: boolean } }) {
  const half = size / 2;
  return (
    <View style={{ position: 'absolute', top: 0, left: side === 'right' ? half : 0, width: half, height: size, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', top: 0, left: side === 'right' ? -half : 0, width: size, height: size, transform: [{ rotate: `${degrees}deg` }] }}>
        <View style={{ position: 'absolute', top: 0, left: side === 'right' ? 0 : half, width: half, height: size, overflow: 'hidden', backgroundColor: palette.complete }}>
          {label ? <DayLabel label={label.text} strong={label.strong} size={size} left={side === 'right' ? 0 : -half} rotate={-degrees} color="onComplete" /> : null}
        </View>
      </View>
    </View>
  );
}

/** The share as a slice of the completion color, from the top, over the solid track. */
function Slice({ share, size, label, strong }: { share: number; size: number; label?: string; strong?: boolean }) {
  const degrees = share * 360;
  const onDone = label === undefined ? undefined : { text: label, strong };
  return (
    <View style={{ width: size, height: size, borderRadius: radius.round, overflow: 'hidden', backgroundColor: palette.track }}>
      {label !== undefined ? <DayLabel label={label} strong={strong} size={size} color="textPrimary" /> : null}
      {share > 0 && share <= 0.5 ? <Half side="right" degrees={degrees} size={size} label={onDone} /> : null}
      {share > 0.5 ? (
        <>
          {/* Past half, the right half is whole. It reaches a hair past the middle so no seam shows. */}
          <View style={{ position: 'absolute', top: 0, left: size / 2 - 0.5, width: size / 2 + 0.5, height: size, overflow: 'hidden', backgroundColor: palette.complete }}>
            {label !== undefined ? <DayLabel label={label} strong={strong} size={size} left={-(size / 2 - 0.5)} color="onComplete" /> : null}
          </View>
          <Half side="left" degrees={degrees - 180} size={size} label={onDone} />
        </>
      ) : null}
    </View>
  );
}

/**
 * A day as a circle, the same in every week and calendar. Partly done: a slice of the completion
 * color on the track. All done: solid completion color with a gold ring. None: solid track.
 * Future days are faint and can't be tapped.
 */
export function DayCircle({ share, size, label, strong, future, onPress, accessibilityLabel }: {
  share: number;
  size: number;
  /** A day number, light over the done part and dark over the track. */
  label?: string;
  strong?: boolean;
  future?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const s = future ? 0 : Math.min(1, Math.max(0, share));
  const full = s >= 1;
  const body = full ? (
    <StatusRing done width={sizes.ring}>
      <View style={{ width: size - sizes.ring * 2, height: size - sizes.ring * 2, borderRadius: radius.round, backgroundColor: palette.complete, alignItems: 'center', justifyContent: 'center' }}>
        {label !== undefined ? <T variant={strong ? 'captionStrong' : 'caption'} color="onComplete">{label}</T> : null}
      </View>
    </StatusRing>
  ) : (
    <Slice share={s} size={size} label={label} strong={strong} />
  );
  const faded = future ? { opacity: futureOpacity } : null;
  if (!onPress || future) {
    return (
      <View style={faded} accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel}>
        {body}
      </View>
    );
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} hitSlop={Math.max(0, (sizes.touch - size) / 2)} style={({ pressed }) => pressed && styles.pressed}>
      {body}
    </Pressable>
  );
}

/** The days of a week as circles under their initials; today's initial bold in the accent. */
export function WeekCircles({ days, today, shareOf, onPick, size = 38 }: {
  days: readonly string[];
  today: string;
  shareOf: (day: string) => number;
  onPick?: (day: string) => void;
  size?: number;
}) {
  return (
    <View style={[styles.row, { justifyContent: 'space-between' }]}>
      {days.map((day) => {
        const future = day > today;
        const share = shareOf(day);
        const initial = weekdayInitial(day);
        return (
          <View key={day} style={{ alignItems: 'center', gap: space.xs }}>
            <T variant={day === today ? 'captionStrong' : 'caption'} color={day === today ? 'accent' : 'textSecondary'}>{initial}</T>
            <DayCircle
              share={share}
              size={size}
              future={future}
              onPress={onPick ? () => onPick(day) : undefined}
              accessibilityLabel={`${longDay(day)}${future ? '' : `, ${share >= 1 ? 'done' : share > 0 ? `${Math.round(share * 100)}% done` : 'not done'}`}`}
            />
          </View>
        );
      })}
    </View>
  );
}

const INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
function weekdayInitial(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return INITIALS[new Date(y, m - 1, d).getDay()];
}
function longDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}
