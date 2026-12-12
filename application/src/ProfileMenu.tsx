// The card that opens from your avatar on Today: edit your profile, or open Settings.
import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { margin, radius, space } from './theme.ts';
import { Icon, T, styles, useTheme } from './ui.tsx';

/** `top` is where the card starts, just under the avatar that opened it. */
export function ProfileMenu({ visible, top, onClose }: { visible: boolean; top: number; onClose: () => void }) {
  const { palette } = useTheme();
  // Opened once the card has closed, so the next screen isn't blocked by it.
  const [pending, setPending] = useState<Href | null>(null);

  const item = (href: Href, icon: Parameters<typeof Icon>[0]['name'], label: string) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        setPending(href);
        onClose();
      }}
      style={({ pressed }) => [styles.row, { gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg, opacity: pressed ? 0.6 : 1 }]}
    >
      <Icon name={icon} size={20} color="inkSoft" />
      <T variant="bodyStrong">{label}</T>
    </Pressable>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      onDismiss={() => {
        const href = pending;
        setPending(null);
        if (href) router.push(href);
      }}
    >
      <Pressable accessibilityLabel="Close menu" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.15)' }} onPress={onClose}>
        <View
          style={{
            position: 'absolute',
            top,
            right: margin,
            minWidth: 200,
            backgroundColor: palette.card,
            borderRadius: radius.lg,
            paddingVertical: space.xs,
            shadowColor: '#000',
            shadowOpacity: 0.15,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 6 },
          }}
        >
          {item('/edit-profile', 'pencil', 'Edit')}
          <View style={{ height: 1, backgroundColor: palette.divider, marginHorizontal: space.lg }} />
          {item('/settings', 'gearshape', 'Settings')}
        </View>
      </Pressable>
    </Modal>
  );
}
