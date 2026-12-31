import { usePathname, useRouter, type Href } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { roleOf } from './logic';
import { groupsFor } from './menuItems';
import { useStore } from './store';
import { useTheme } from './theme';
import { Avatar, Btn, Card, Icon, IconBtn, Row, Toggle, Txt } from './ui';
import { useSettings } from './useSettings';

/** The three-line button on the main screens, with the menu it opens. */
export function MenuButton() {
  const { db, me, can, signOut } = useStore(); const { set } = useSettings(); const c = useTheme(), i = useSafeAreaInsets(), r = useRouter(), path = usePathname();
  const [open, setOpen] = useState(false); const [sec, setSec] = useState(''); const [x] = useState(() => new Animated.Value(-1));
  useEffect(() => { if (!open) return; let on = true; AccessibilityInfo.isReduceMotionEnabled().then(still => { if (on) Animated.timing(x, { toValue: 0, duration: still ? 0 : 200, useNativeDriver: true }).start(); }); return () => { on = false; }; }, [open, x]);
  const close = (then?: () => void) => Animated.timing(x, { toValue: -1, duration: 140, useNativeDriver: true }).start(() => { setOpen(false); then?.(); });
  const go = (to: Href) => close(() => { if (['/', '/queue', '/patients'].includes(String(to))) r.navigate(to); else r.push(to); });
  const main = ([['Today', 'ticket-confirmation-outline', '/'], ['Queue', 'format-list-numbered', '/queue', 'queue.view'], ['Patients', 'account-multiple-outline', '/patients', 'patients.view']] as [string, string, Href, string?][]).filter(m => !m[3] || can(m[3]));
  return <>
    <IconBtn icon="menu" label="Open menu" onPress={() => { x.setValue(-1); setOpen(true); }} />
    <Modal visible={open} transparent animationType="none" onRequestClose={() => close()} statusBarTranslucent navigationBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.shade, opacity: x.interpolate({ inputRange: [-1, 0], outputRange: [0, 1] }) }]}><Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={() => close()} style={{ flex: 1 }} /></Animated.View>
      <Animated.View style={{ width: '84%', maxWidth: 360, height: '100%', backgroundColor: c.bg, borderTopRightRadius: 24, borderBottomRightRadius: 24, overflow: 'hidden', transform: [{ translateX: x.interpolate({ inputRange: [-1, 0], outputRange: [-360, 0] }) }] }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Your details" onPress={() => go('/profile')} style={{ backgroundColor: c.hero, padding: 18, paddingTop: i.top + 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Avatar who={me} size={50} /><View style={{ flex: 1 }}><Txt v="head" lines={1} color={c.onHero}>{me?.name ?? ''}</Txt><Txt v="sub" lines={1} color={c.heroSub}>{[roleOf(db, me)?.name, db.settings.clinicName].filter(Boolean).join(' · ')}</Txt></View><Icon name="chevron-right" color={c.heroSub} />
        </Pressable>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14, gap: 10 }}>
          <Card pad={false}>{main.map(([l, ic, to], k) => <Row key={l} last={k === main.length - 1} icon={ic} title={l} t={path === to ? 'good' : 'brand'} right={path === to ? <Icon name="check" size={20} color={c.good} /> : undefined} onPress={() => go(to)} />)}</Card>
          {groupsFor(can).map(([g, ic, items]) => { const on = sec === g; return <Card key={g} pad={false}><Row last={!on} icon={ic} title={g} right={<Icon name={on ? 'chevron-up' : 'chevron-down'} />} onPress={() => setSec(on ? '' : g)} />{on && items.map((m, k) => <Row key={m[0]} last={k === items.length - 1} icon={m[2]} t="plain" title={m[0]} onPress={() => go(m[3])} />)}</Card>; })}
          <Card><Toggle label="Dark mode" note={db.settings.theme === 'system' ? 'Same as this phone now' : undefined} value={c.dark} onChange={on => set({ theme: on ? 'dark' : 'light' })} /></Card>
        </ScrollView>
        <View style={{ padding: 14, paddingBottom: Math.max(i.bottom, 14), borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.line }}><Btn kind="bad" icon="logout" label="Sign out" onPress={() => close(signOut)} /></View>
      </Animated.View>
    </Modal>
  </>;
}
