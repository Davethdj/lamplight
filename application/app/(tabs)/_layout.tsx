import { NativeTabs } from 'expo-router/native-tabs';
import { useLogQt } from '../../src/capture.ts';
import { useSession } from '../../src/session.tsx';
import { useTheme } from '../../src/ui.tsx';

export default function TabsLayout() {
  const { palette } = useTheme();
  const { incoming } = useSession();
  const logQt = useLogQt();
  return (
    // Icons only: each hidden label still names its tab for VoiceOver.
    <NativeTabs tintColor={palette.lampText}>
      {/* Screen pads for the safe area itself, so the tabs leave its scroll view's insets alone. */}
      <NativeTabs.Trigger name="index" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label hidden>Main</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'flame', selected: 'flame.fill' }} />
      </NativeTabs.Trigger>
      {/* A button, not a page: it opens the in-app camera, then Log QT. */}
      <NativeTabs.Trigger name="capture" disabled listeners={{ tabPress: logQt }}>
        <NativeTabs.Trigger.Label hidden>Log QT</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon src={require('../../assets/tabs/log-qt.png')} renderingMode="original" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="people" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label hidden>People</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} />
        {incoming.length > 0 ? <NativeTabs.Trigger.Badge>{String(incoming.length)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
