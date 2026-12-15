// The floating tab bar: Main and People, with the camera between them to log a quiet time.
import React, { forwardRef, type ComponentRef } from 'react';
import { Pressable, View, type PressableProps } from 'react-native';
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLogQt } from '../../src/capture.ts';
import { useSession } from '../../src/session.tsx';
import { gradients, linearGradient, palette, radius, sizes, space } from '../../src/theme.ts';
import { Glass, Icon, styles, type IconName } from '../../src/ui.tsx';

/** One tab: its icon in the accent while it's open, else the inactive gray. Icons only. */
const TabButton = forwardRef<ComponentRef<typeof Pressable>, TabTriggerSlotProps & { icon: IconName; label: string; badge?: boolean }>(
  function TabButton({ icon, label, badge, isFocused, ...rest }, ref) {
    return (
      <Pressable
        ref={ref}
        {...(rest as PressableProps)}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: isFocused }}
        style={{ width: sizes.touch + space.md, height: sizes.touch, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name={icon} size={24} color={isFocused ? 'accent' : 'iconInactive'} />
        {badge ? (
          <View style={{ position: 'absolute', top: 8, right: 14, width: 9, height: 9, borderRadius: radius.round, backgroundColor: palette.accent, borderWidth: 1.5, borderColor: palette.surface }} />
        ) : null}
      </Pressable>
    );
  },
);

/** The camera: a round button in the camera gradient, the only place that gradient appears. */
function CameraButton() {
  const logQt = useLogQt();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Log quiet time"
      onPress={logQt}
      style={({ pressed }) => [
        {
          width: sizes.cameraButton,
          height: sizes.cameraButton,
          borderRadius: radius.round,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundImage: linearGradient(gradients.camera),
        },
        pressed && styles.pressed,
      ]}
    >
      <Icon name="camera.fill" size={26} color="onCamera" />
    </Pressable>
  );
}

/**
 * The glass pill floating over the page. It stands in for TabList's own view (`asChild`), so the
 * triggers stay its direct children: that's where the tabs find their routes.
 */
function TabBar({ children }: { children?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom - space.sm, space.md), alignItems: 'center', pointerEvents: 'box-none' }}>
      <Glass height={sizes.tabBar} style={{ paddingHorizontal: space.sm }}>
        <View style={[styles.row, { gap: space.lg }]}>{children}</View>
      </Glass>
    </View>
  );
}

export default function TabsLayout() {
  const { incoming } = useSession();
  return (
    <Tabs>
      <TabSlot />
      <TabList asChild>
        <TabBar>
          <TabTrigger name="index" href="/" asChild>
            <TabButton icon="leaf.fill" label="Main" />
          </TabTrigger>
          <CameraButton />
          <TabTrigger name="people" href="/people" asChild>
            <TabButton icon="person.2.fill" label="People" badge={incoming.length > 0} />
          </TabTrigger>
        </TabBar>
      </TabList>
    </Tabs>
  );
}
