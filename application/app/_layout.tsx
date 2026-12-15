import { useEffect } from 'react';
import { Stack, router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { Newsreader_500Medium_Italic, Newsreader_600SemiBold } from '@expo-google-fonts/newsreader';
import { Figtree_400Regular, Figtree_600SemiBold } from '@expo-google-fonts/figtree';
import { useFonts } from 'expo-font';
import { SessionProvider, useSession } from '../src/session.tsx';
import { useBackgroundSync } from '../src/sync.ts';
import { palette, typography } from '../src/theme.ts';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** How long the splash can stay up while the app loads, in ms. */
const SPLASH_WAIT = 4000;

function useReminderTaps(ready: boolean) {
  const last = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!ready || !last) return;
    if (last.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    router.push('/check-in');
    Notifications.clearLastNotificationResponse();
  }, [ready, last]);
}

function RootStack() {
  const { status } = useSession();
  const [fontsLoaded, fontError] = useFonts({ Newsreader_500Medium_Italic, Newsreader_600SemiBold, Figtree_400Regular, Figtree_600SemiBold });
  const fontsReady = fontsLoaded || fontError !== null;
  useBackgroundSync();
  useReminderTaps(status === 'ready');

  useEffect(() => {
    if (status !== 'loading' && fontsReady) SplashScreen.hideAsync().catch(() => undefined);
  }, [status, fontsReady]);
  // Without a connection, loading can take a while: after a few seconds the loading screen, which
  // says so, replaces the splash.
  useEffect(() => {
    const timer = setTimeout(() => SplashScreen.hideAsync().catch(() => undefined), SPLASH_WAIT);
    return () => clearTimeout(timer);
  }, []);

  if (!fontsReady) return null;

  const modal = { presentation: 'modal' as const, headerShown: true };
  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          // Headers float over the page, so its glow runs up behind them.
          headerTransparent: true,
          headerTintColor: palette.accent,
          headerTitleStyle: { color: palette.textPrimary, fontFamily: typography.heading.fontFamily, fontSize: typography.heading.fontSize },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: palette.background },
        }}
      >
        <Stack.Protected guard={status === 'unconfigured'}>
          <Stack.Screen name="setup" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={status === 'signedOut' || status === 'loading'}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={status === 'needsName'}>
          <Stack.Screen name="welcome" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={status === 'ready'}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Main' }} />
          <Stack.Screen name="group/[id]/index" options={{ title: '' }} />
          <Stack.Screen name="group/[id]/notes" options={{ title: 'Notes' }} />
          <Stack.Screen name="group/[id]/add" options={{ ...modal, title: 'Add members' }} />
          <Stack.Screen name="group/[id]/settings" options={{ title: 'Group settings' }} />
          <Stack.Screen name="group/[id]/chat" options={{ title: 'Chat' }} />
          <Stack.Screen name="group/[id]/week" options={{ title: 'Weekly recap' }} />
          <Stack.Screen name="group/[id]/members" options={{ title: 'Members' }} />
          <Stack.Screen name="group/[id]/prayers" options={{ title: 'Prayer requests' }} />
          <Stack.Screen name="group/[id]/checkin/[cid]" options={{ title: 'Quiet time' }} />
          <Stack.Screen name="person/[uid]" options={{ title: '' }} />
          <Stack.Screen name="check-in" options={{ ...modal, title: 'Today' }} />
          <Stack.Screen name="log-qt" options={{ presentation: 'fullScreenModal', headerShown: true, title: 'Log quiet time' }} />
          <Stack.Screen name="camera" options={{ presentation: 'fullScreenModal', headerShown: false, title: 'Camera', statusBarStyle: 'light' }} />
          <Stack.Screen name="new-group" options={{ ...modal, title: 'New group' }} />
          <Stack.Screen name="join/index" options={{ ...modal, title: 'Join a group' }} />
          <Stack.Screen name="join/[code]" options={{ ...modal, title: 'Join a group' }} />
          <Stack.Screen name="add-friend" options={{ ...modal, title: 'Add a friend' }} />
          <Stack.Screen name="friend/[code]" options={{ ...modal, title: 'Add a friend' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="blocked" options={{ title: 'Blocked people' }} />
          <Stack.Screen name="edit-profile" options={{ title: 'Edit profile' }} />
          <Stack.Screen name="history" options={{ title: 'Reading history' }} />
          <Stack.Screen name="activity" options={{ title: 'Activity' }} />
          <Stack.Screen name="friends" options={{ title: 'Friends' }} />
        </Stack.Protected>
        <Stack.Screen name="scripture" options={{ title: 'Bible' }} />
        <Stack.Screen name="legal/[doc]" options={{ title: '' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SessionProvider>
      <RootStack />
    </SessionProvider>
  );
}
