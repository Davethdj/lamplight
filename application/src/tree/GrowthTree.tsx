// The growth tree behind Main: the stage your streak has reached, on a faint green glow with a soft
// stream beneath it. A new stage grows in over the old one. With `scrollY`, it stays put while the
// page scrolls up over it, and blurs and fades away.
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { treeStage } from '../domain/encouragement.ts';
import { glows, gradients, motion, space } from '../theme.ts';
import { T } from '../ui.tsx';
import { ART_SIZE, STAGE_ART } from './stages.tsx';

/** How far the page scrolls before the tree has gone. */
const FADE_DISTANCE = 280;
/** The art draws larger than its frame, as the page's centerpiece. */
const SCALE = 1.15;
const SCENE = ART_SIZE * SCALE;

/** A soft teal-blue stream running under the tree. */
function Stream() {
  return (
    <Svg width="100%" height={56} viewBox="0 0 400 56" preserveAspectRatio="none" style={{ position: 'absolute', bottom: space.lg }}>
      <Defs>
        <LinearGradient id="stream" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={gradients.stream[0]} stopOpacity="0" />
          <Stop offset="0.35" stopColor={gradients.stream[1]} stopOpacity="0.28" />
          <Stop offset="0.7" stopColor={gradients.stream[2]} stopOpacity="0.22" />
          <Stop offset="1" stopColor={gradients.stream[2]} stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Path d="M0 30 C70 14 130 44 200 30 C270 16 330 42 400 28 L400 40 C330 54 270 28 200 42 C130 56 70 26 0 42 Z" fill="url(#stream)" />
    </Svg>
  );
}

function Art({ index }: { index: number }) {
  const Stage = STAGE_ART[index] ?? STAGE_ART[0];
  return (
    <View style={{ transform: [{ scale: SCALE }] }}>
      <Stage />
    </View>
  );
}

export function GrowthTree({ streak, scrollY }: { streak: number; scrollY?: Animated.Value }) {
  const { index, stage, next, daysToNext } = treeStage(streak);
  // The stage on show, and the one it's growing out of while the change plays.
  const [stages, setStages] = useState<{ shown: number; leaving: number | null }>({ shown: index, leaving: null });
  const [grow] = useState(() => new Animated.Value(1));
  if (stages.shown !== index) setStages({ shown: index, leaving: stages.shown });

  useEffect(() => {
    if (stages.leaving === null) return;
    grow.setValue(0);
    Animated.timing(grow, { toValue: 1, duration: motion.tree, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
      if (finished) setStages((s) => ({ ...s, leaving: null }));
    });
  }, [stages.leaving, stages.shown, grow]);

  const toGo = next ? `${daysToNext} ${daysToNext === 1 ? 'day' : 'days'} to ${next.name.toLowerCase()}` : 'Fully grown';
  // Along the first FADE_DISTANCE of scrolling, each value follows `outputRange`.
  const along = (stops: number[], outputRange: number[]) =>
    scrollY ? scrollY.interpolate({ inputRange: stops.map((s) => s * FADE_DISTANCE), outputRange, extrapolate: 'clamp' }) : outputRange[0];

  return (
    <Animated.View accessible accessibilityLabel={`${stage.name}. ${streak}-day streak. ${toGo}.`} style={{ alignItems: 'center', opacity: along([0.35, 1], [1, 0]) }}>
      <View style={{ width: '100%', height: SCENE, alignItems: 'center', justifyContent: 'flex-end' }}>
        <View style={[StyleSheet.absoluteFill, { backgroundImage: glows.tree }]} />
        <Stream />
        {stages.leaving !== null ? (
          <Animated.View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'flex-end', opacity: grow.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
            <Art index={stages.leaving} />
          </Animated.View>
        ) : null}
        <Animated.View style={{ opacity: grow, transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }}>
          <Art index={stages.shown} />
        </Animated.View>
        {scrollY ? (
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: along([0, 0.45], [0, 1]) }]}>
            <BlurView intensity={30} tint="light" style={StyleSheet.absoluteFill} />
          </Animated.View>
        ) : null}
      </View>
      <T variant="heading" style={{ marginTop: space.sm }}>{stage.name}</T>
      <T variant="caption" color="textSecondary">{toGo}</T>
    </Animated.View>
  );
}
