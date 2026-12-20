import {
  TabList,
  TabListProps,
  Tabs,
  TabSlot,
  TabTrigger,
  TabTriggerSlotProps,
} from 'expo-router/ui';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

import { MaxContentWidth, Palette, Spacing } from '@/constants/theme';

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="home" href="/" asChild><TabButton icon="home-outline">Trang chủ</TabButton></TabTrigger>
          <TabTrigger name="classes" href="/classes" asChild><TabButton icon="calendar-outline">Lớp học</TabButton></TabTrigger>
          <TabTrigger name="pt" href="/pt" asChild><TabButton icon="leaf-outline">Hướng dẫn</TabButton></TabTrigger>
          <TabTrigger name="packages" href="/packages" asChild><TabButton icon="card-outline">Gói tập</TabButton></TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild><TabButton icon="person-outline">Cá nhân</TabButton></TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

export function TabButton({
  children,
  isFocused,
  icon,
  ...props
}: TabTriggerSlotProps & { icon?: keyof typeof Ionicons.glyphMap }) {
  return (
    <Pressable {...props} style={({ pressed }) => [styles.tabButton, pressed && styles.pressed]}>
      <ThemedView
        type={isFocused ? 'backgroundSelected' : 'backgroundElement'}
        style={styles.tabButtonView}
      >
        {icon ? <Ionicons name={icon} size={21} color={isFocused ? Palette.accentInk : Palette.muted}/> : null}
        <ThemedText
          numberOfLines={1}
          style={styles.tabLabel}
          type="small"
          themeColor={isFocused ? 'text' : 'textSecondary'}
        >
          {children}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  return (
    <View {...props} style={styles.tabListContainer}>
      <ThemedView type="backgroundElement" style={styles.innerContainer}>
        {props.children}
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    backgroundColor: Palette.surface,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    width: '100%',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  innerContainer: {
    paddingVertical: 0,
    paddingHorizontal: 0,
    borderRadius: Spacing.five,
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 1,
    gap: Spacing.one,
    maxWidth: MaxContentWidth,
  },
  tabLabel: { fontSize: 12, lineHeight: 18 },
  tabButton: { flex: 1, minWidth: 0 },
  pressed: {
    opacity: 0.7,
  },
  tabButtonView: {
    minHeight: 56,
    gap: 4,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.one,
    borderRadius: Spacing.three,
  },
});
