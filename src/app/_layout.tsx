import { AnekLatin_600SemiBold } from '@expo-google-fonts/anek-latin/600SemiBold';
import { AnekLatin_700Bold } from '@expo-google-fonts/anek-latin/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider, useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import { Btn, Empty, SaveWarning, Toaster } from '../lib/ui';

function Root() {
  const { db, me, loading, loadError, reload } = useStore(); const c = useTheme();
  // Browser-drawn parts such as scrollbars follow the look chosen in the app.
  useEffect(() => { if (Platform.OS === 'web') document.documentElement.style.colorScheme = c.dark ? 'dark' : 'light'; }, [c.dark]);
  const [fonts, fontError] = useFonts({ AnekLatin_600SemiBold, AnekLatin_700Bold }); const wait = loading || (!fonts && !fontError);
  if (wait || loadError) return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: c.bg }}>{wait ? <ActivityIndicator color={c.brand} /> : <Empty icon="database-alert-outline" title="Your clinic data couldn’t be opened" body="Nothing has been deleted. Close other apps and try again." action={<Btn label="Try again" onPress={reload} />} />}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <SaveWarning />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Protected guard={!db.ready}><Stack.Screen name="setup" /></Stack.Protected>
        <Stack.Protected guard={db.ready && !me}><Stack.Screen name="sign-in" /></Stack.Protected>
        <Stack.Protected guard={db.ready && !!me}>
          <Stack.Screen name="(tabs)" />
          {['add-patient', 'patient/[id]', 'consult/[id]', 'bill/[id]', 'dues', 'invoices', 'sale-receipt/[id]', 'products', 'sell', 'reports', 'day-report', 'follow-ups', 'notices', 'staff', 'staff-edit', 'roles', 'role', 'treatments', 'profile', 'help', 'settings/clinic', 'settings/fees', 'settings/queue', 'settings/messages', 'settings/documents', 'settings/look'].map(n => <Stack.Screen key={n} name={n} />)}
        </Stack.Protected>
      </Stack>
      <Toaster />
    </View>
  );
}
export default function Layout() { return <SafeAreaProvider><StoreProvider><Root /></StoreProvider></SafeAreaProvider>; }
