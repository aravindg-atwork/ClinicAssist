import { NativeTabs } from 'expo-router/native-tabs';
import React from 'react';
import { useTheme } from '../../lib/theme';
/** iPhone uses the system's own tab bar. Other phones use _layout.tsx. */
export default function TabLayout() {
  const c = useTheme(); const T = NativeTabs.Trigger;
  return <NativeTabs tintColor={c.brand}>
    <T name="index"><T.Icon sf={{ default: 'ticket', selected: 'ticket.fill' }} /><T.Label>Today</T.Label></T>
    <T name="queue" ><T.Icon sf="list.number" /><T.Label>Queue</T.Label></T>
    <T name="patients" disableTransparentOnScrollEdge><T.Icon sf={{ default: 'person.2', selected: 'person.2.fill' }} /><T.Label>Patients</T.Label></T>
    <T name="more"><T.Icon sf={{ default: 'square.grid.2x2', selected: 'square.grid.2x2.fill' }} /><T.Label>More</T.Label></T>
  </NativeTabs>;
}
