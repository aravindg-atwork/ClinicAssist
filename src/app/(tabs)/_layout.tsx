import { Tabs } from 'expo-router';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../lib/theme';
import { Icon } from '../../lib/ui';
const T: [string, string, string][] = [['index', 'Today', 'ticket-confirmation-outline'], ['queue', 'Queue', 'format-list-numbered'], ['patients', 'Patients', 'account-multiple-outline'], ['more', 'More', 'dots-grid']];
export default function TabLayout() {
  const c = useTheme(), i = useSafeAreaInsets();
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: c.brandText, tabBarInactiveTintColor: c.faint, tabBarStyle: { backgroundColor: c.card, borderTopColor: c.line, height: 60 + i.bottom, paddingTop: 4 }, tabBarLabelStyle: { fontSize: 12, fontWeight: '600' } }}>{T.map(([name, title, icon]) => <Tabs.Screen key={name} name={name} options={{ title, tabBarIcon: ({ color }) => <Icon name={icon} size={24} color={String(color)} /> }} />)}</Tabs>;
}
