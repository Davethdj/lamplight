// The streak tree behind the top of Main. Placeholder art; the stages live in domain/encouragement.ts.
import { Animated, StyleSheet, View } from 'react-native';
import { treeStage } from './domain/encouragement.ts';
import { space } from './theme.ts';
import { Icon, T, styles, useTheme } from './ui.tsx';

/** How far the page scrolls before the tree has gone. */
const FADE_DISTANCE = 260;
/** The tree draws larger than the stage sizes, as the page's centerpiece. */
const SCALE = 1.5;
/**
 * iOS views can't blur here without a native library, so the blur is drawn: copies of the tree
 * in two rings that spread apart as the page scrolls, each faint, which together read as a blur.
 */
const BLUR_RADIUS = 10;
const COPY_OPACITY = 0.25;
const ring = (count: number, radius: number) =>
  Array.from({ length: count }, (_, i) => ({ x: Math.cos((2 * Math.PI * i) / count) * radius, y: Math.sin((2 * Math.PI * i) / count) * radius }));
const BLUR_OFFSETS = [...ring(8, BLUR_RADIUS), ...ring(8, BLUR_RADIUS / 2)];

type Stage = ReturnType<typeof treeStage>['stage'];

function Tree({ stage, toGo, milestone }: { stage: Stage; toGo: string; milestone?: string | null }) {
  const { palette } = useTheme();
  const size = stage.size * SCALE;
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.lg }}>
      <View style={{ height: 230, justifyContent: 'flex-end', alignItems: 'center' }}>
        {stage.decor ? <T style={{ fontSize: 30, marginBottom: -10 }}>{stage.decor}</T> : null}
        <T style={{ fontSize: size, lineHeight: size * 1.2 }}>{stage.art}</T>
        <View style={{ width: 210, height: 18, borderRadius: 9, backgroundColor: palette.cardAlt, marginTop: -8 }} />
      </View>
      <T variant="heading" style={{ marginTop: space.md }}>{stage.name}</T>
      <T variant="caption" color="inkSoft">{toGo}</T>
      {milestone ? (
        <View style={[styles.row, { gap: space.xs, marginTop: space.sm }]}>
          <Icon name="leaf.fill" size={16} color="done" />
          <T variant="bodyStrong" color="lampText">{milestone}</T>
        </View>
      ) : null}
    </View>
  );
}

/**
 * The tree on the page background. With `scrollY`, it stays where it is while the page scrolls
 * over it, and blurs and fades until it has gone.
 */
export function StreakTree({ streak, milestone, scrollY }: { streak: number; milestone?: string | null; scrollY?: Animated.Value }) {
  const { stage, next, daysToNext } = treeStage(streak);
  const toGo = next ? `${daysToNext} more ${daysToNext === 1 ? 'day' : 'days'} to ${next.name.toLowerCase()}` : 'Fully grown';
  const tree = <Tree stage={stage} toGo={toGo} milestone={milestone} />;
  // Along the first FADE_DISTANCE of scrolling, each value follows `outputRange`.
  const along = (stops: number[], outputRange: number[]) =>
    scrollY!.interpolate({ inputRange: stops.map((s) => s * FADE_DISTANCE), outputRange, extrapolate: 'clamp' });
  return (
    <View accessible accessibilityLabel={`${stage.name}. ${streak}-day streak. ${toGo}.`}>
      {scrollY ? (
        <>
          {/* The sharp tree gives way to the blurred one, which spreads, then fades out. */}
          <Animated.View style={{ opacity: along([0, 0.25], [1, 0]) }}>{tree}</Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: along([0, 0.25, 0.7, 1], [0, 1, 1, 0]) }]}>
            {BLUR_OFFSETS.map((o, i) => (
              <Animated.View
                key={i}
                style={[
                  StyleSheet.absoluteFill,
                  { opacity: COPY_OPACITY, transform: [{ translateX: along([0, 0.7], [0, o.x]) }, { translateY: along([0, 0.7], [0, o.y]) }] },
                ]}
              >
                {tree}
              </Animated.View>
            ))}
          </Animated.View>
        </>
      ) : (
        tree
      )}
    </View>
  );
}
