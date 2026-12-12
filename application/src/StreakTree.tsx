// The streak tree at the top of Today. Placeholder art; the stages live in domain/encouragement.ts.
import { Animated, View } from 'react-native';
import { treeStage } from './domain/encouragement.ts';
import { space } from './theme.ts';
import { T, useTheme } from './ui.tsx';

/** How far the page scrolls before the tree has faded out. */
const FADE_DISTANCE = 260;
/** The tree draws larger than the stage sizes, as the page's centerpiece. */
const SCALE = 1.5;

/** Sits on the page background. With `scrollY`, it fades out as the page scrolls down. */
export function StreakTree({ streak, milestone, scrollY }: { streak: number; milestone?: string | null; scrollY?: Animated.Value }) {
  const { palette } = useTheme();
  const { stage, next, daysToNext } = treeStage(streak);
  const toGo = next ? `${daysToNext} more ${daysToNext === 1 ? 'day' : 'days'} to ${next.name.toLowerCase()}` : 'Fully grown';
  const size = stage.size * SCALE;
  const opacity = scrollY?.interpolate({ inputRange: [0, FADE_DISTANCE], outputRange: [1, 0], extrapolate: 'clamp' }) ?? 1;
  return (
    <Animated.View
      accessible
      accessibilityLabel={`${stage.name}. ${streak}-day streak. ${toGo}.`}
      style={{ alignItems: 'center', paddingVertical: space.lg, opacity }}
    >
      <View style={{ height: 230, justifyContent: 'flex-end', alignItems: 'center' }}>
        {stage.decor ? <T style={{ fontSize: 30, marginBottom: -10 }}>{stage.decor}</T> : null}
        <T style={{ fontSize: size, lineHeight: size * 1.2 }}>{stage.art}</T>
        <View style={{ width: 210, height: 18, borderRadius: 9, backgroundColor: palette.cardAlt, marginTop: -8 }} />
      </View>
      <T variant="heading" style={{ marginTop: space.md }}>{stage.name}</T>
      <T variant="caption" color="inkSoft">{toGo}</T>
      {milestone ? <T variant="bodyStrong" color="lampText" style={{ marginTop: space.sm }}>{milestone}</T> : null}
    </Animated.View>
  );
}
