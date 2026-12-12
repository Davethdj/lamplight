// The card that opens from your avatar on Today: edit your name or photo, or open Settings.
import { useState } from 'react';
import { Alert, Modal, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { act } from './act.ts';
import { renameProfile, setProfilePhoto } from './backend/profiles.ts';
import { LIMITS } from './backend/types.ts';
import { pickAvatar } from './photo.ts';
import { useReady } from './session.tsx';
import { margin, radius, space } from './theme.ts';
import { Icon, T, styles, useTheme } from './ui.tsx';

type Action = 'name' | 'photo' | 'settings';

/** `top` is where the card starts, just under the avatar that opened it. */
export function ProfileMenu({ visible, top, onClose }: { visible: boolean; top: number; onClose: () => void }) {
  const { db, me, profile, groups } = useReady();
  const { palette } = useTheme();
  // Runs once the card has closed, so a prompt or the next screen isn't blocked by it.
  const [pending, setPending] = useState<Action | null>(null);

  const choose = (action: Action) => {
    setPending(action);
    onClose();
  };

  const run = (action: Action) => {
    if (action === 'settings') {
      router.push('/settings');
    } else if (action === 'name') {
      Alert.prompt('Your name', 'Friends and groups see this name.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Save',
          onPress: (value?: string) => {
            const name = (value ?? '').trim().slice(0, LIMITS.name);
            if (name && name !== profile?.name) void act(() => renameProfile(db, me, name, groups.map((g) => g.id)));
          },
        },
      ], 'plain-text', profile?.name ?? '');
    } else {
      const pick = () => act(async () => {
        const picked = await pickAvatar();
        if (picked) await setProfilePhoto(db, me, picked);
      });
      if (!profile?.photo) {
        void pick();
        return;
      }
      Alert.alert('Profile photo', undefined, [
        { text: 'Choose a new photo', onPress: () => void pick() },
        { text: 'Remove photo', style: 'destructive', onPress: () => void act(() => setProfilePhoto(db, me, null)) },
        { text: 'Cancel', style: 'cancel' },
      ]);
    }
  };

  const item = (action: Action, icon: Parameters<typeof Icon>[0]['name'], label: string) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => choose(action)}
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
        const action = pending;
        setPending(null);
        if (action) run(action);
      }}
    >
      <Pressable accessibilityLabel="Close menu" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.15)' }} onPress={onClose}>
        <View
          style={{
            position: 'absolute',
            top,
            right: margin,
            minWidth: 230,
            backgroundColor: palette.card,
            borderRadius: radius.lg,
            paddingVertical: space.xs,
            shadowColor: '#000',
            shadowOpacity: 0.15,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 6 },
          }}
        >
          {item('name', 'pencil', 'Edit name')}
          <View style={{ height: 1, backgroundColor: palette.divider, marginHorizontal: space.lg }} />
          {item('photo', 'person.crop.circle', 'Edit profile photo')}
          <View style={{ height: 1, backgroundColor: palette.divider, marginHorizontal: space.lg }} />
          {item('settings', 'gearshape', 'Settings')}
        </View>
      </Pressable>
    </Modal>
  );
}
