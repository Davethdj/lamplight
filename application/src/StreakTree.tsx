// The streak tree at the top of Today. Placeholder art; the stages live in domain/encouragement.ts.
import { View } from 'react-native';
import { treeStage } from './domain/encouragement.ts';
import { space } from './theme.ts';
import { Card, T, useTheme } from './ui.tsx';

export function StreakTree({ streak, milestone }: { streak: number; milestone?: string | null }) {
  const { palette } = useTheme();
  const { stage, next, daysToNext } = treeStage(streak);
  const toGo = next ? `${daysToNext} more ${daysToNext === 1 ? 'day' : 'days'} to ${next.name.toLowerCase()}` : 'Fully grown';
  return (
    <Card style={{ alignItems: 'center' }} accessibilityLabel={`${stage.name}. ${streak}-day streak. ${toGo}.`}>
      <View style={{ height: 132, justifyContent: 'flex-end', alignItems: 'center' }}>
        {stage.decor ? <T style={{ fontSize: 22, marginBottom: -8 }}>{stage.decor}</T> : null}
        <T style={{ fontSize: stage.size, lineHeight: stage.size * 1.2 }}>{stage.art}</T>
        <View style={{ width: 150, height: 14, borderRadius: 7, backgroundColor: palette.cardAlt, marginTop: -6 }} />
      </View>
      <T variant="heading" style={{ marginTop: space.sm }}>{stage.name}</T>
      <T variant="caption" color="inkSoft">{toGo}</T>
      {milestone ? <T variant="bodyStrong" color="lampText" style={{ marginTop: space.sm }}>{milestone}</T> : null}
    </Card>
  );
}
