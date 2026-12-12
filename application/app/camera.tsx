// The in-app camera: a viewfinder, a shutter, and a button for the photo library. The first photo
// goes on to Log QT; with `more=1` the photo goes back to the Log QT screen that asked for it.
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { act } from '../src/act.ts';
import { deliverPhoto, draftFor } from '../src/capture.ts';
import { pickPhoto, shrinkPhoto } from '../src/photo.ts';
import { useReady } from '../src/session.tsx';
import { space } from '../src/theme.ts';
import { Button, T } from '../src/ui.tsx';

const WHITE = '#FFFFFF';
const SHUTTER = 76;
const SIDE = 52;

export default function CameraScreen() {
  const { more } = useLocalSearchParams<{ more?: string }>();
  const { db, me, today } = useReady();
  const insets = useSafeAreaInsets();
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);

  // Ask once; after a no, the screen points to Settings and the library still works.
  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) void requestPermission();
  }, [permission, requestPermission]);

  // Leaving without a photo hands Log QT nothing.
  useEffect(() => () => deliverPhoto(null), []);

  const use = async (photo: string) => {
    if (more) {
      deliverPhoto(photo);
      router.back();
      return;
    }
    const draft = await draftFor(db, me, today, photo);
    if (draft) router.replace('/log-qt');
    else router.back();
  };

  const shoot = () =>
    act(async () => {
      const picture = await camera.current?.takePictureAsync({ quality: 0.8 });
      if (picture) await use(await shrinkPhoto(picture.uri));
    }, setBusy);

  const library = () =>
    act(async () => {
      const photo = await pickPhoto('library');
      if (photo) await use(photo);
    }, setBusy);

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {permission?.granted ? (
        <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" />
      ) : permission && !permission.canAskAgain ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md }}>
          <T align="center" style={{ color: WHITE }}>Camera access is off.</T>
          <Button label="Open Settings" kind="secondary" onPress={() => void Linking.openSettings()} />
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={() => router.back()}
        hitSlop={12}
        style={[styles.round, { position: 'absolute', top: insets.top + space.sm, left: space.lg }]}
      >
        <SymbolView name="xmark" size={18} tintColor={WHITE} />
      </Pressable>

      <View style={[styles.bar, { paddingBottom: insets.bottom + space.xl }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Choose from library" onPress={library} disabled={busy} style={styles.library}>
          <SymbolView name="photo.on.rectangle" size={24} tintColor={WHITE} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Take photo"
          onPress={shoot}
          disabled={busy || !permission?.granted}
          style={[styles.shutter, { opacity: permission?.granted ? 1 : 0.4 }]}
        >
          {busy ? <ActivityIndicator color={WHITE} /> : <View style={styles.shutterInner} />}
        </Pressable>
        <View style={{ width: SIDE }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  library: {
    width: SIDE,
    height: SIDE,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: WHITE,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutter: { width: SHUTTER, height: SHUTTER, borderRadius: SHUTTER / 2, borderWidth: 4, borderColor: WHITE, alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: SHUTTER - 16, height: SHUTTER - 16, borderRadius: (SHUTTER - 16) / 2, backgroundColor: WHITE },
});
