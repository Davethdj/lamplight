import { useId, useState } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, FeGaussianBlur, Filter, LinearGradient, Path, Stop } from 'react-native-svg';
import { partDotTone } from './domain/completion.ts';
import { shortWeekday, parseDayKey } from './domain/dates.ts';
import { groupColorIndex } from './domain/groups.ts';
import { Avatar, Icon, T, styles } from './ui.tsx';
import { completion, futureOpacity, gradients, groupColors, linearGradient, palette, radius, sizes, space } from './theme.ts';

const clamp = (share: number) => Math.max(0, Math.min(1, share));

/** A face's ring describes today's status, with a page-colored gap inside. */
export function StatusAvatar({ name, photo, done, size = 40 }: {
  name: string;
  photo?: string | null;
  done: boolean;
  size?: number;
}) {
  return (
    <View
      accessible
      accessibilityLabel={`${name}, ${done ? 'done' : 'not done'}`}
      style={{ padding: sizes.ring, borderRadius: radius.round, backgroundColor: done ? palette.dotGold : palette.statusGray, backgroundImage: done ? linearGradient(gradients.amber) : undefined }}
    >
      <View style={{ padding: sizes.ringGap, borderRadius: radius.round, backgroundColor: palette.background }}>
        <Avatar name={name} size={size} photo={photo} />
      </View>
    </View>
  );
}

export function Streak({ count, size = 'md', label, personalBest }: {
  count: number;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  personalBest?: boolean;
}) {
  const icon = size === 'sm' ? completion.dayText : size === 'md' ? 18 : 22;
  return (
    <View style={[styles.row, { gap: 3 }]} accessible accessibilityLabel={`${count}-day streak${label ? ` ${label}` : ''}${personalBest ? ', personal best' : ''}`}>
      <Icon name="leaf.fill" size={icon} color="accent" />
      <T
        variant={size === 'sm' ? 'captionStrong' : size === 'md' ? 'bodyStrong' : 'heading'}
        color={personalBest ? 'fruitText' : 'textPrimary'}
        style={size === 'sm' ? { fontSize: completion.dayText } : undefined}
      >{count}</T>
    </View>
  );
}

/** A number over what it counts, for rows of totals. */
export function Stat({ value, label, leaf }: { value: string; label: string; leaf?: boolean }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }} accessible accessibilityLabel={`${label}: ${value}`}>
      <View style={[styles.row, { gap: space.xs }]}>
        {leaf ? <Icon name="leaf.fill" size={20} color="accent" /> : null}
        <T variant="number">{value}</T>
      </View>
      <T variant="caption" color="textSecondary" align="center">{label}</T>
    </View>
  );
}

/** A group's picture, or its initials. */
export function GroupAvatar({ id, name, photo, size = 44 }: { id: string; name: string; photo?: string | null; size?: number }) {
  return <Avatar name={name} size={size} photo={photo} fill={groupColors[groupColorIndex(id, groupColors.length)]} />;
}

/** Reading progress, independent of quiet-time completion. */
export function ProgressBar({ share, style }: { share: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ height: sizes.bar, borderRadius: radius.bar, backgroundColor: palette.track, overflow: 'hidden' }, style]}>
      <View style={{ width: `${clamp(share) * 100}%`, height: '100%', borderRadius: radius.bar, backgroundColor: palette.complete }} />
    </View>
  );
}

/** A flat indication of whether you personally logged a quiet time. */
export function PartDot({ mine, full, size }: { mine: boolean; full: boolean; size: number }) {
  const tone = partDotTone(mine, full);
  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderRadius: radius.round,
        backgroundColor: tone === 'gold' ? palette.dotGold : tone === 'green' ? palette.dotGreen : palette.surface,
        borderWidth: mine ? 0 : completion.dotStroke,
        borderColor: palette.hollowStroke,
      }}
    />
  );
}

export function GroupProgressBar({ share, mine }: { share: number; mine: boolean }) {
  const amount = clamp(share);
  const full = amount === 1;
  return (
    <View style={[styles.row, { gap: space.sm }]} accessible accessibilityLabel={mine ? 'You did your part' : 'You haven’t logged for this group'}>
      <PartDot mine={mine} full={full} size={completion.barDot} />
      <View style={{ flex: 1, height: sizes.groupBar, borderRadius: radius.round, backgroundColor: palette.track }}>
        {amount > 0 ? (
          <View style={{
            width: `${amount * 100}%`,
            height: '100%',
            borderRadius: radius.round,
            backgroundColor: full ? palette.dotGold : palette.dotGreen,
            backgroundImage: linearGradient(full ? gradients.amber : gradients.complete, 90),
            boxShadow: full ? completion.amberGlow : undefined,
          }} />
        ) : null}
      </View>
    </View>
  );
}

/** A group ring has a contribution dot. A personal ring leaves its center clear. */
export function DayRing({ share, mine, size, today = false, future = false }: {
  share: number;
  mine?: boolean;
  size: number;
  today?: boolean;
  future?: boolean;
}) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const gradient = `day-fill-${id}`;
  const glow = `day-glow-${id}`;
  const amount = future ? 0 : clamp(share);
  const full = amount === 1;
  const center = size / 2;
  const arcRadius = size * completion.ringRadius;
  const strokeWidth = size <= completion.calendarSize ? completion.calendarStroke : completion.ringStroke;
  const angle = amount * Math.PI * 2;
  const endX = center + arcRadius * Math.sin(angle);
  const endY = center - arcRadius * Math.cos(angle);
  const path = `M ${center} ${center - arcRadius} A ${arcRadius} ${arcRadius} 0 ${amount > 0.5 ? 1 : 0} 1 ${endX} ${endY}`;
  const gradientColors = full ? gradients.amber : gradients.complete;
  const bleed = full ? completion.amberBlur : 0;
  const canvasSize = size + 2 * bleed;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', opacity: future ? futureOpacity : 1 }}>
      <Svg width={canvasSize} height={canvasSize} viewBox={`${-bleed} ${-bleed} ${canvasSize} ${canvasSize}`} style={{ position: 'absolute', top: -bleed, left: -bleed }} accessible={false}>
        <Defs>
          <LinearGradient id={gradient} x1={0} y1={0} x2={size} y2={size} gradientUnits="userSpaceOnUse">
            {gradientColors.map((color, index) => <Stop key={color} offset={index / (gradientColors.length - 1)} stopColor={color} />)}
          </LinearGradient>
          {full ? <Filter id={glow} x="-25%" y="-25%" width="150%" height="150%"><FeGaussianBlur stdDeviation={completion.amberBlur / 2} /></Filter> : null}
        </Defs>
        <Circle cx={center} cy={center} r={arcRadius} stroke={today ? palette.todayTrack : palette.track} strokeWidth={strokeWidth} fill="none" />
        {full ? (
          <>
            <Circle cx={center} cy={center} r={arcRadius} stroke={completion.amberGlowColor} opacity={completion.amberGlowOpacity} strokeWidth={strokeWidth} fill="none" filter={`url(#${glow})`} />
            <Circle cx={center} cy={center} r={arcRadius} stroke={`url(#${gradient})`} strokeWidth={strokeWidth} fill="none" />
          </>
        ) : amount > 0 ? (
          <Path d={path} stroke={`url(#${gradient})`} strokeWidth={strokeWidth} strokeLinecap="round" fill="none" />
        ) : null}
      </Svg>
      {!future && mine !== undefined ? <PartDot mine={mine} full={full} size={completion.ringDot} /> : null}
    </View>
  );
}

/** The common label, tap target and Today capsule, used in both calendars and weeks. */
export function DayCell({ label, today, future, share, mine, size, calendar, onPress, description }: {
  label: string;
  today: boolean;
  future: boolean;
  share: number;
  mine?: boolean;
  size: number;
  calendar?: boolean;
  onPress?: () => void;
  description: string;
}) {
  const box: ViewStyle = {
    width: '100%',
    alignItems: 'center',
    paddingTop: completion.capsulePaddingTop,
    paddingBottom: completion.capsulePaddingBottom,
    paddingHorizontal: completion.capsulePaddingX,
    borderRadius: calendar ? completion.calendarCapsuleRadius : completion.capsuleRadius,
    borderWidth: completion.capsuleBorder,
    backgroundColor: today ? palette.todayCapsuleFill : 'transparent',
    borderColor: today ? palette.todayCapsuleBorder : 'transparent',
  };
  const accessibilityLabel = today ? `Today, ${description}` : description;
  const content = (
    <>
      <T variant={today ? 'captionStrong' : 'caption'} color={today ? 'todayText' : 'textSecondary'} style={{ fontSize: completion.dayText }} numberOfLines={1}>
        {label}
      </T>
      <DayRing share={share} mine={mine} size={size} today={today} future={future} />
    </>
  );
  return onPress && !future ? (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} style={({ pressed }) => [box, pressed && styles.pressed]}>
      {content}
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={accessibilityLabel} style={box}>{content}</View>
  );
}

export function WeekCircles({ days, today, shareOf, mineOf, onPick }: {
  days: readonly string[];
  today: string;
  shareOf: (day: string) => number;
  mineOf?: (day: string) => boolean;
  onPick?: (day: string) => void;
}) {
  const [width, setWidth] = useState(0);
  const size = Math.min(completion.ringSize, Math.floor(width / 7) - 2);
  return (
    <View style={styles.row} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {size > 0 ? days.map((day) => {
        const future = day > today;
        const share = shareOf(day);
        const mine = mineOf?.(day);
        const label = parseDayKey(day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
        const status = future ? 'upcoming' : share >= 1 ? 'done' : share > 0 ? `${Math.round(share * 100)}% done` : 'not done';
        return (
          <View key={day} style={{ flex: 1 }}>
            <DayCell
              label={shortWeekday(day)}
              today={day === today}
              future={future}
              share={share}
              mine={mine}
              size={size}
              onPress={onPick ? () => onPick(day) : undefined}
              description={`${label}, ${status}${!future && mine !== undefined ? (mine ? ', you did your part' : ', you haven’t logged') : ''}`}
            />
          </View>
        );
      }) : null}
    </View>
  );
}
