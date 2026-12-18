// The launch screen: a seed settles, a stem draws up, two leaves unfurl and the wordmark rises
// in. While the app is still loading after that, the sprout sways; once it's loaded it settles and
// fades into the app. Its background is the same image as the system launch screen, so the
// handoff from one to the other doesn't show. Everything moves on the UI thread.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';
import { ease, uncoverLaunch, whenReduceMotionKnown } from './motion.ts';
import { fonts, palette, sprout } from './theme.ts';

const BACKGROUND = require('../assets/launch-background.png');

/** From the sprout's 60-unit drawing to points. */
const pt = (units: number) => (units * sprout.size) / sprout.units;
const SEED = { x: pt(30), y: pt(52) };
/** Where each leaf meets the stem: its pivot as it unfurls. */
const LEFT_JOINT = { x: pt(30), y: pt(36) };
const RIGHT_JOINT = { x: pt(30), y: pt(30) };
/** The stem's tip with its round cap, to the bottom of the seed: the window that reveals it. */
const STEM_TOP = pt(28) - pt(sprout.stemWidth) / 2;
const STEM_WINDOW = SEED.y + pt(3) - STEM_TOP;

const LEFT_LEAF = 'M30 36 C30 28 24 22 13 23 C14 32 21 36 30 36Z';
const RIGHT_LEAF = 'M30 30 C30 22 36 15 48 16 C47 25 40 30 30 30Z';

const drawing = { width: sprout.size, height: sprout.size, viewBox: `0 0 ${sprout.units} ${sprout.units}` };

function grow(value: Animated.Value, at: number, duration: number) {
  return Animated.timing(value, { toValue: 1, delay: at, duration, easing: ease, useNativeDriver: true });
}

export function Sprout({ ready, onShown, onDone }: {
  /** Whether the app has loaded. */
  ready: boolean;
  /** Called once this has drawn, to take down the system launch screen. */
  onShown: () => void;
  /** Called after it has faded out. */
  onDone: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [seed] = useState(() => new Animated.Value(0));
  const [stem] = useState(() => new Animated.Value(0));
  const [leftLeaf] = useState(() => new Animated.Value(0));
  const [rightLeaf] = useState(() => new Animated.Value(0));
  const [wordmark] = useState(() => new Animated.Value(0));
  const [sway] = useState(() => new Animated.Value(0));
  const [shown] = useState(() => new Animated.Value(1));
  const [introDone, setIntroDone] = useState(false);
  const leaving = useRef(false);
  const readyNow = useRef(ready);
  const swaying = useRef<Animated.CompositeAnimation | null>(null);
  const started = useRef(false);

  useEffect(() => {
    readyNow.current = ready;
  }, [ready]);

  // Starts once the background has drawn, so the first frame matches the system launch screen.
  const start = () => {
    if (started.current) return;
    started.current = true;
    requestAnimationFrame(() => onShown());
    void whenReduceMotionKnown().then((reduce) => {
      if (reduce) {
        [seed, stem, leftLeaf, rightLeaf, wordmark].forEach((v) => v.setValue(1));
        setIntroDone(true);
        return;
      }
      Animated.parallel([
        grow(seed, sprout.seedAt, sprout.seedFor),
        grow(stem, sprout.stemAt, sprout.stemFor),
        grow(leftLeaf, sprout.leftLeafAt, sprout.leafFor),
        grow(rightLeaf, sprout.rightLeafAt, sprout.leafFor),
        grow(wordmark, sprout.wordmarkAt, sprout.wordmarkFor),
      ]).start(() => setIntroDone(true));
      setTimeout(() => {
        if (readyNow.current) return;
        const half = sprout.swayCycle / 2;
        const turn = (to: number, duration: number) =>
          Animated.timing(sway, { toValue: to, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true });
        const run = Animated.sequence([
          turn(sprout.swayTurn, half / 2),
          Animated.loop(Animated.sequence([turn(-sprout.swayTurn, half), turn(sprout.swayTurn, half)])),
        ]);
        swaying.current = run;
        run.start();
      }, sprout.swayAt);
    });
  };

  // Loaded, and the intro over: settle to upright, then fade into the app.
  useEffect(() => {
    if (!ready || !introDone || leaving.current) return;
    leaving.current = true;
    const fade = () => {
      uncoverLaunch();
      Animated.timing(shown, { toValue: 0, duration: sprout.fadeOut, easing: ease, useNativeDriver: true }).start(() => onDone());
    };
    const run = swaying.current;
    if (!run) {
      fade();
      return;
    }
    run.stop();
    sway.stopAnimation((angle) => {
      const settle = 200 + (Math.abs(angle) / sprout.swayTurn) * 500;
      Animated.timing(sway, { toValue: 0, duration: settle, easing: ease, useNativeDriver: true }).start(fade);
    });
  }, [ready, introDone, shown, sway, onDone]);

  const reveal = stem.interpolate({ inputRange: [0, 1], outputRange: [STEM_WINDOW, 0] });
  const leaf = (value: Animated.Value, turn: number, joint: { x: number; y: number }) => ({
    transformOrigin: [joint.x, joint.y, 0],
    transform: [
      { rotate: value.interpolate({ inputRange: [0, 1], outputRange: [`${turn}deg`, '0deg'] }) },
      { scale: value },
    ],
  });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: shown, backgroundColor: palette.background }]}>
      {/* Sized to the screen: left to itself, the picture keeps its own, smaller size. */}
      <Image source={BACKGROUND} style={{ position: 'absolute', top: 0, left: 0, width, height }} resizeMode="cover" fadeDuration={0} onLoad={start} onError={start} />
      <View
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: insets.top, paddingBottom: insets.bottom }}
        accessible
        accessibilityLabel="Wellspring"
      >
        <View style={{ width: sprout.size, height: sprout.size }}>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: seed }]}>
            <Svg {...drawing}>
              <Ellipse cx={30} cy={54} rx={14} ry={2.5} fill={sprout.shadow} fillOpacity={sprout.shadowOpacity} />
            </Svg>
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: seed, transformOrigin: [SEED.x, SEED.y, 0], transform: [{ scale: seed }] }]}>
            <Svg {...drawing}>
              <Circle cx={30} cy={52} r={3} fill={sprout.seed} />
            </Svg>
          </Animated.View>
          {/* The stem and leaves sway together around the stem's base. */}
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                transformOrigin: [SEED.x, SEED.y, 0],
                transform: [{ rotate: sway.interpolate({ inputRange: [-10, 10], outputRange: ['-10deg', '10deg'] }) }],
              },
            ]}
          >
            {/* A window that slides up over the stem while the stem holds still: it draws upward. */}
            <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: STEM_TOP, height: STEM_WINDOW, overflow: 'hidden', transform: [{ translateY: reveal }] }}>
              <Animated.View style={{ position: 'absolute', left: 0, top: -STEM_TOP, transform: [{ translateY: Animated.multiply(reveal, -1) }] }}>
                <Svg {...drawing}>
                  <Path d="M30 52 C30 44 30 36 30 28" stroke={sprout.stem} strokeWidth={sprout.stemWidth} strokeLinecap="round" fill="none" />
                </Svg>
              </Animated.View>
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, leaf(leftLeaf, sprout.leafTurn, LEFT_JOINT)]}>
              <Svg {...drawing}>
                <Defs>
                  <LinearGradient id="sprout-left" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0" stopColor={sprout.leafLight} />
                    <Stop offset="1" stopColor={sprout.leafDark} />
                  </LinearGradient>
                </Defs>
                <Path d={LEFT_LEAF} fill="url(#sprout-left)" />
              </Svg>
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, leaf(rightLeaf, -sprout.leafTurn, RIGHT_JOINT)]}>
              <Svg {...drawing}>
                <Defs>
                  {/* Mirrored, so both leaves are lightest at their tips. */}
                  <LinearGradient id="sprout-right" x1="1" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={sprout.leafLight} />
                    <Stop offset="1" stopColor={sprout.leafDark} />
                  </LinearGradient>
                </Defs>
                <Path d={RIGHT_LEAF} fill="url(#sprout-right)" />
              </Svg>
            </Animated.View>
          </Animated.View>
        </View>
        <Animated.Text
          style={{
            marginTop: sprout.wordmarkGap,
            fontFamily: fonts.wordmark,
            fontSize: sprout.wordmarkSize,
            color: palette.textPrimary,
            opacity: wordmark,
            transform: [{ translateY: wordmark.interpolate({ inputRange: [0, 1], outputRange: [sprout.wordmarkRise, 0] }) }],
          }}
          accessible={false}
        >
          Wellspring
        </Animated.Text>
      </View>
    </Animated.View>
  );
}
