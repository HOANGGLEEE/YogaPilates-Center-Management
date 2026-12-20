import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';

export default function AppTabs() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'unspecified' ? 'light' : scheme];

  return (
    <NativeTabs
      backgroundColor={colors.background}
      indicatorColor={colors.backgroundSelected}
      labelVisibilityMode="labeled"
      labelStyle={{ selected: { color: colors.text } }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Trang chủ</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="home" sf="house" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="classes">
        <NativeTabs.Trigger.Label>Lớp học</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="calendar_month" sf="calendar" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="pt">
        <NativeTabs.Trigger.Label>Hướng dẫn</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="self_improvement" sf="person" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="packages">
        <NativeTabs.Trigger.Label>Gói tập</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="card_membership" sf="creditcard" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Cá nhân</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon md="account_circle" sf="person.crop.circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
