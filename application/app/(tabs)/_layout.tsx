import { NativeTabs } from 'expo-router/native-tabs';
import { useLogQt } from '../../src/capture.ts';
import { useSession } from '../../src/session.tsx';
import { useTheme } from '../../src/ui.tsx';

export default function TabsLayout() {
  const { palette } = useTheme();
  const { incoming } = useSession();
  const logQt = useLogQt();
  return (
    <NativeTabs tintColor={palette.lampText}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'flame', selected: 'flame.fill' }} />
      </NativeTabs.Trigger>
      {/* A button, not a page: it opens the camera and saves the photo to today's QT. */}
      <NativeTabs.Trigger name="capture" disabled listeners={{ tabPress: logQt }}>
        <NativeTabs.Trigger.Label>Log QT</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={require('../../assets/tabs/log-qt.png')} renderingMode="original" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="people">
        <NativeTabs.Trigger.Label>People</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} />
        {incoming.length > 0 ? <NativeTabs.Trigger.Badge>{String(incoming.length)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
