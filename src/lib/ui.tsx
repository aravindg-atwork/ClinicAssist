import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cleanPhone, dayOf, fmtDay, fmtMonth, parseDay, WEEK } from './logic';
import { photoUri } from './photos';
import { SF } from './sf';
import { onToast, toast, useStore } from './store';
import { tone, useTheme, type Tone } from './theme';
import { SEMI, num, TYPE } from './type';
import type { Staff } from './types';

export type IconName = keyof typeof MaterialCommunityIcons.glyphMap;
export const Icon = ({ name, size = 22, color }: { name: string; size?: number; color?: string }) => { const c = useTheme(), own = <MaterialCommunityIcons name={name as IconName} size={size} color={color ?? c.sub} />; return Platform.OS === 'ios' && SF[name] ? <SymbolView name={SF[name]} size={size} tintColor={color ?? c.sub} resizeMode="scaleAspectFit" fallback={own} /> : own; };

type TxtProps = { children: React.ReactNode; v?: 'title' | 'head' | 'body' | 'sub' | 'small'; color?: string; bold?: boolean; style?: StyleProp<TextStyle>; lines?: number };
export function Txt({ children, v = 'body', color, bold, style, lines }: TxtProps) {
  const c = useTheme();
  return <Text numberOfLines={lines} style={[TYPE[v], { color: color ?? (v === 'sub' || v === 'small' ? c.sub : c.text) }, bold && (v === 'title' || v === 'head' ? null : { fontWeight: '600' }), style]}>{children}</Text>;
}

// ---- page frame ----
export function Screen({ title, back = true, left, right, children, footer, scroll = true, tabs }: { title?: string; back?: boolean; left?: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; scroll?: boolean; tabs?: boolean }) {
  const c = useTheme(), i = useSafeAreaInsets(), r = useRouter();
  return (
    <KeyboardAvoidingView collapsable={false} style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
      {title !== undefined && (
        <View style={[s.bar, { paddingTop: i.top + 6, backgroundColor: c.bg }]}>
          {back && <IconBtn icon="arrow-left" label="Go back" onPress={() => (r.canGoBack() ? r.back() : r.replace('/'))} />}
          {left}
          <Txt v={back ? 'head' : 'title'} lines={1} style={{ flex: 1, marginLeft: back || left ? 4 : 8 }}>{title}</Txt>
          {right}
        </View>
      )}
      {scroll ? <ScrollView contentContainerStyle={[s.page, { paddingBottom: footer || tabs ? 24 : i.bottom + 32 }]} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">{children}</ScrollView> : <View style={{ flex: 1 }}>{children}</View>}
      {footer && <View style={[s.footer, { backgroundColor: c.card, borderColor: c.line, paddingBottom: Math.max(i.bottom, 12) }]}>{footer}</View>}
    </KeyboardAvoidingView>
  );
}
/** Shown in place of a screen this person's role can't open. */
export const NoAccess = ({ title }: { title: string }) => <Screen title={title}><Empty icon="lock-outline" title="Your role can’t open this" body="Ask a clinic admin if you need it." /></Screen>;
export const Missing = ({ title }: { title: string }) => <Screen title={title}><Empty icon="help-circle-outline" title="Not found" body="It may have been deleted." /></Screen>;

export const Card = ({ children, style, pad = true }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; pad?: boolean }) => { const c = useTheme(); return <View style={[s.card, { backgroundColor: c.card }, pad && { padding: 16, gap: 12 }, style]}>{children}</View>; };
export const Section = ({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) => <View style={{ gap: 10 }}><View style={s.between}><Txt v="head">{title}</Txt>{right}</View>{children}</View>;

// ---- buttons ----
export function Btn({ label, onPress, icon, kind = 'main', busy, disabled, small, style }: { label: string; onPress: () => void; icon?: string; kind?: 'main' | 'soft' | 'line' | 'bad' | 'light'; busy?: boolean; disabled?: boolean; small?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  const [bg, fg] = kind === 'main' ? [c.brand, c.onBrand] : kind === 'soft' ? [c.brandSoft, c.brandText] : kind === 'bad' ? [c.badSoft, c.bad] : kind === 'light' ? ['#FFFFFF', '#0B4741'] : ['transparent', c.text];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} aria-disabled={!!disabled || !!busy} aria-busy={!!busy} disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [s.btn, small && s.btnSm, { backgroundColor: bg, borderColor: kind === 'line' ? c.line : bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : <>{icon && <Icon name={icon} size={small ? 17 : 20} color={fg} />}<Text numberOfLines={1} style={{ color: fg, fontWeight: '600', fontSize: small ? 14 : 16 }}>{label}</Text></>}
    </Pressable>
  );
}
export const IconBtn = ({ icon, label, onPress, color, badge }: { icon: string; label: string; onPress: () => void; color?: string; badge?: boolean }) => { const c = useTheme(); return <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={4} onPress={onPress} style={({ pressed }) => [s.iconBtn, pressed && { backgroundColor: c.line }]}><Icon name={icon} size={24} color={color ?? c.text} />{badge && <View style={[s.dot, { backgroundColor: c.warm, borderColor: c.bg }]} />}</Pressable>; };
/** Shortcuts, two to a line, on one sheet. */
export const Shortcuts = ({ items }: { items: { icon: string; label: string; onPress: () => void }[] }) => { const c = useTheme(); return <Figures>{items.map(x => <Pressable key={x.label} accessibilityRole="button" accessibilityLabel={x.label} onPress={x.onPress} style={({ pressed }) => ({ flexGrow: 1, flexBasis: '40%', minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, backgroundColor: pressed ? c.raised : c.card })}><Icon name={x.icon} size={21} color={c.brandText} /><Txt v="sub" bold lines={1} color={c.text}>{x.label}</Txt></Pressable>)}</Figures>; };
export const Tag = ({ label, t = 'plain' }: { label: string; t?: Tone }) => { const c = useTheme(); const [bg, fg] = tone(c, t); return <View style={[s.tag, { backgroundColor: bg }]}><Text style={{ color: fg, fontSize: 12, fontWeight: '600' }}>{label}</Text></View>; };

export function Chips<T extends string>({ options, value, onChange, wrap, label }: { options: (T | { v: T; label: string })[]; value: T | T[] | undefined; onChange: (v: T) => void; wrap?: boolean; label?: string }) {
  const c = useTheme(), strip = useRef<React.ComponentRef<typeof ScrollView>>(null), shown = useRef(false);
  const body = options.map(o => {
    const v = typeof o === 'string' ? o : o.v, text = typeof o === 'string' ? o : o.label, on = Array.isArray(value) ? value.includes(v) : value === v;
    return <Pressable key={v} accessibilityRole="button" accessibilityLabel={text} aria-selected={on} onPress={() => onChange(v)} onLayout={on && !wrap ? e => { if (shown.current) return; shown.current = true; const { x, width } = e.nativeEvent.layout; if (x + width > 240) strip.current?.scrollTo({ x: x - 60, animated: false }); } : undefined} style={[s.chip, { backgroundColor: on ? c.brand : c.card }]}><Text style={{ color: on ? c.onBrand : c.text, fontSize: 14, fontWeight: on ? '600' : '400' }}>{text}</Text></Pressable>;
  });
  return <View style={{ gap: 6 }}>{label && <Txt v="sub" bold>{label}</Txt>}{wrap ? <View style={s.wrap}>{body}</View> : <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>{body}</ScrollView>}</View>;
}

/** Two to four views of the same thing, side by side. */
export function Segments<T extends string>({ options, value, onChange }: { options: { v: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const c = useTheme();
  return <View style={{ flexDirection: 'row', backgroundColor: c.line, borderRadius: 12, padding: 3 }}>{options.map(o => { const on = o.v === value; return <Pressable key={o.v} accessibilityRole="button" accessibilityLabel={o.label} aria-selected={on} onPress={() => onChange(o.v)} style={{ flex: 1, minHeight: 40, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, backgroundColor: on ? c.card : 'transparent' }}><Txt v="sub" bold={on} lines={1} color={on ? c.text : c.sub}>{o.label}</Txt></Pressable>; })}</View>;
}

// ---- inputs ----
export function Field({ label, error, hint, prefix, right, style, ...p }: { label: string; error?: string; hint?: string; prefix?: string; right?: React.ReactNode; style?: StyleProp<ViewStyle> } & Omit<TextInputProps, 'style'>) {
  const c = useTheme(); const [on, setOn] = useState(false); const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  return (
    <View style={[{ gap: 6 }, style]}>
      <Pressable accessible={false} onPress={() => ref.current?.focus()}><Txt v="sub" bold>{label}</Txt></Pressable>
      <View style={[s.input, { backgroundColor: c.raised, borderColor: error ? c.bad : on ? c.brand : c.line, alignItems: p.multiline ? 'flex-start' : 'center' }]}>
        {prefix && <Txt color={c.sub} style={{ paddingTop: p.multiline ? 12 : 0 }}>{prefix}</Txt>}
        <TextInput ref={ref} accessibilityLabel={label} placeholderTextColor={c.faint} {...p} onFocus={e => { setOn(true); p.onFocus?.(e); }} onBlur={e => { setOn(false); p.onBlur?.(e); }}
          style={[{ flex: 1, minWidth: 0, color: c.text, fontSize: 16, paddingVertical: 12 }, p.multiline && { minHeight: 76, textAlignVertical: 'top' }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]} />
        {right}
      </View>
      {error ? <Txt v="small" color={c.bad}>{error}</Txt> : hint ? <Txt v="small">{hint}</Txt> : null}
    </View>
  );
}
export const Search = ({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) => {
  const c = useTheme();
  return <View style={[s.input, { backgroundColor: c.card, borderColor: c.line }]}><Icon name="magnify" /><TextInput accessibilityLabel={placeholder} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={c.faint} autoCorrect={false} style={[{ flex: 1, minWidth: 0, color: c.text, fontSize: 16, paddingVertical: 12 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]} />{!!value && <IconBtn icon="close" label="Clear search" onPress={() => onChange('')} />}</View>;
};
export const Toggle = ({ label, note, value, onChange, disabled }: { label: string; note?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) => {
  const c = useTheme();
  return <Pressable accessibilityRole="switch" accessibilityLabel={label} aria-checked={value} aria-disabled={disabled} disabled={disabled} onPress={() => onChange(!value)} style={[s.between, { minHeight: 44, opacity: disabled ? 0.55 : 1 }]}><View style={{ flex: 1 }}><Txt>{label}</Txt>{note && <Txt v="small">{note}</Txt>}</View><View style={[s.track, { backgroundColor: value ? c.brand : c.line }]}><View style={[s.knob, { alignSelf: value ? 'flex-end' : 'flex-start' }]} /></View></Pressable>;
};
/** Opens a calendar in place, so it also works inside a sheet. */
export function DateField({ label, value, onChange, min, max }: { label: string; value?: string; onChange: (d?: string) => void; min?: string; max?: string }) {
  const c = useTheme(); const [open, setOpen] = useState(false);
  const [m, setM] = useState(() => { const d = value ? parseDay(value) : new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const lead = m.getDay(), count = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  const cells = [...Array(lead).fill(0), ...Array.from({ length: count }, (_, k) => k + 1)]; while (cells.length % 7) cells.push(0);
  return (
    <View style={{ gap: 6 }}>
      <Txt v="sub" bold>{label}</Txt>
      <View style={[s.input, { backgroundColor: c.raised, borderColor: open ? c.brand : c.line }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value ? fmtDay(value) : 'not set'}`} onPress={() => setOpen(!open)} style={{ flex: 1, flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 12 }}><Icon name="calendar" size={20} /><Txt color={value ? c.text : c.faint}>{value ? fmtDay(value) : 'Choose a date'}</Txt></Pressable>
        {!!value && <IconBtn icon="close" label={`Clear ${label}`} onPress={() => onChange(undefined)} />}
      </View>
      {open && <View style={[s.card, { backgroundColor: c.card, padding: 8 }]}>
        <View style={s.between}><IconBtn icon="chevron-left" label="Previous month" onPress={() => setM(new Date(m.getFullYear(), m.getMonth() - 1, 1))} /><Txt bold>{fmtMonth(m)}</Txt><IconBtn icon="chevron-right" label="Next month" onPress={() => setM(new Date(m.getFullYear(), m.getMonth() + 1, 1))} /></View>
        <View style={{ flexDirection: 'row' }}>{WEEK.map(w => <Txt key={w} v="small" style={{ width: '14.28%', textAlign: 'center' }}>{w}</Txt>)}</View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{cells.map((d, k) => {
          if (!d) return <View key={k} style={{ width: '14.28%', height: 42 }} />;
          const day = dayOf(new Date(m.getFullYear(), m.getMonth(), d)), on = day === value, off = (!!min && day < min) || (!!max && day > max);
          return <Pressable key={k} accessibilityRole="button" accessibilityLabel={fmtDay(day)} disabled={off} onPress={() => { onChange(day); setOpen(false); }} style={{ width: '14.28%', height: 42, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.3 : 1 }}><View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.brand : 'transparent', borderWidth: day === dayOf() ? 1 : 0, borderColor: c.brand }}><Text style={{ color: on ? c.onBrand : c.text }}>{d}</Text></View></Pressable>;
        })}</View>
      </View>}
    </View>
  );
}

// ---- lists ----
export function Row({ icon, t = 'brand', title, sub, right, onPress, last, left }: { icon?: string; t?: Tone; title: string; sub?: string; right?: React.ReactNode; onPress?: () => void; last?: boolean; left?: React.ReactNode }) {
  const c = useTheme(); const [bg, fg] = tone(c, t);
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={onPress ? `${title}${sub ? ', ' + sub : ''}` : undefined} disabled={!onPress} onPress={onPress} style={({ pressed }) => [s.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line }, pressed && { backgroundColor: c.raised }]}>
      {left ?? (icon && <View style={[s.square, { backgroundColor: bg }]}><Icon name={icon} size={20} color={fg} /></View>)}
      <View style={{ flex: 1, minWidth: 0 }}><Txt bold lines={2}>{title}</Txt>{!!sub && <Txt v="small" lines={2}>{sub}</Txt>}</View>
      {right ?? (onPress && <Icon name="chevron-right" size={20} color={c.faint} />)}
    </Pressable>
  );
}
export const Token = ({ n, t = 'brand', size = 44 }: { n: number | string; t?: Tone; size?: number }) => { const c = useTheme(); const [bg, fg] = tone(c, t); return <View style={{ width: size, height: size, borderRadius: size / 3.2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: fg, fontFamily: SEMI, fontSize: size / 2.3 }}>{n}</Text></View>; };
/** A person's photo, or their first letter. */
export const Avatar = ({ who, size = 44 }: { who?: Pick<Staff, 'name' | 'photo'>; size?: number }) => who?.photo ? <Image accessibilityIgnoresInvertColors source={{ uri: photoUri(who.photo) }} style={{ width: size, height: size, borderRadius: size / 3.2 }} /> : <Token n={who?.name.replace(/^dr\.?\s*/i, '')[0]?.toUpperCase() ?? ''} size={size} />;
export const Empty = ({ icon, title, body, action }: { icon: string; title: string; body?: string; action?: React.ReactNode }) => { const c = useTheme(); return <View style={{ alignItems: 'center', paddingVertical: 36, paddingHorizontal: 24, gap: 8 }}><Icon name={icon} size={38} color={c.faint} /><Txt bold style={{ textAlign: 'center' }}>{title}</Txt>{body && <Txt v="sub" style={{ textAlign: 'center' }}>{body}</Txt>}{action && <View style={{ marginTop: 8 }}>{action}</View>}</View>; };
/** Numbers that belong together, on one sheet with thin rules instead of a box each. */
export const Figures = ({ children }: { children: React.ReactNode }) => { const c = useTheme(); return <View style={[s.card, { flexDirection: 'row', flexWrap: 'wrap', gap: 1, backgroundColor: c.line }]}>{children}</View>; };
export const Stat = ({ label, value, t = 'plain' }: { label: string; value: string | number; t?: Tone }) => { const c = useTheme(); return <View style={{ flexGrow: 1, flexBasis: '40%', paddingVertical: 12, paddingHorizontal: 16, backgroundColor: c.card }}><Text style={[num.mid, { color: t === 'plain' ? c.text : tone(c, t)[1] }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text><Txt v="small">{label}</Txt></View>; };
export const Line = ({ label, value, bold, color }: { label: string; value: string; bold?: boolean; color?: string }) => <View style={s.between}><Txt v={bold ? 'body' : 'sub'} bold={bold} style={{ flex: 1 }}>{label}</Txt><Txt v={bold ? 'body' : 'sub'} bold color={color}>{value}</Txt></View>;

// ---- sheet, messages, confirm ----
export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode }) {
  const c = useTheme(), i = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: c.shade }]} />
        <View style={[s.sheet, { backgroundColor: c.bg }]}>
          <View style={[s.between, { paddingLeft: 20, paddingRight: 10, paddingTop: 12 }]}><Txt v="head" style={{ flex: 1 }}>{title}</Txt><IconBtn icon="close" label="Close" onPress={onClose} /></View>
          <ScrollView style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 14, paddingBottom: footer ? 16 : i.bottom + 20 }}>{children}</ScrollView>
          {footer && <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: Math.max(i.bottom, 16), gap: 8 }}>{footer}</View>}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Toaster() {
  const c = useTheme(), i = useSafeAreaInsets(); const [m, setM] = useState<{ text: string; bad?: boolean; key: number }>(); const [o] = useState(() => new Animated.Value(0));
  useEffect(() => { onToast(setM); }, []);
  useEffect(() => { if (!m) return; Animated.timing(o, { toValue: 1, duration: 180, useNativeDriver: true }).start(); const t = setTimeout(() => Animated.timing(o, { toValue: 0, duration: 140, useNativeDriver: true }).start(() => setM(undefined)), m.bad ? 4500 : 2600); return () => clearTimeout(t); }, [m, o]);
  if (!m) return null;
  return <Animated.View accessibilityLiveRegion="polite" style={{ pointerEvents: 'none', position: 'absolute', top: i.top + 8, left: 16, right: 16, opacity: o, alignItems: 'center' }}><View style={{ backgroundColor: m.bad ? c.badSoft : c.text, borderColor: m.bad ? c.bad : c.text, borderWidth: 1, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12, maxWidth: 480 }}><Txt v="sub" bold color={m.bad ? c.bad : c.bg}>{m.text}</Txt></View></Animated.View>;
}
export const ErrorNote = ({ text }: { text?: string }) => { const c = useTheme(); return text ? <View style={{ backgroundColor: c.badSoft, borderRadius: 12, padding: 12 }}><Txt v="sub" bold color={c.bad}>{text}</Txt></View> : null; };
export const confirm = (title: string, body: string, yes: string, then: () => void) => {
  if (Platform.OS === 'web') { if (window.confirm(`${title}\n${body}`)) then(); return; }
  Alert.alert(title, body, [{ text: 'Keep', style: 'cancel' }, { text: yes, style: 'destructive', onPress: then }]);
};
const open = (url: string, fail: string) => Linking.openURL(url).catch(() => toast(fail, true));
export const callPhone = (p: string) => open(`tel:${cleanPhone(p)}`, 'This device can’t make calls');
export const whatsapp = (p: string, text: string) => open(`https://wa.me/${p ? '91' + cleanPhone(p) : ''}?text=${encodeURIComponent(text)}`, 'WhatsApp couldn’t be opened');
export const SaveWarning = () => { const { saveError } = useStore(); const c = useTheme(), i = useSafeAreaInsets(); return saveError ? <View style={{ backgroundColor: c.badSoft, padding: 12, paddingTop: i.top + 8 }}><Txt v="sub" bold color={c.bad}>Your last change isn’t saved. Free up space on this phone, then make any change to try again.</Txt></View> : null; };

export const s = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 8, minHeight: 52 }, page: { padding: 16, paddingTop: 8, gap: 20, width: '100%', maxWidth: 720, alignSelf: 'center' },
  footer: { padding: 12, paddingHorizontal: 16, borderTopWidth: StyleSheet.hairlineWidth, gap: 8 }, card: { borderRadius: 16, overflow: 'hidden' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  btn: { minHeight: 50, borderRadius: 12, borderWidth: 1, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, btnSm: { minHeight: 44, borderRadius: 10, paddingHorizontal: 12 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }, dot: { position: 'absolute', top: 9, right: 10, width: 11, height: 11, borderRadius: 6, borderWidth: 2 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, alignSelf: 'flex-start' }, chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 10 },
  input: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14 }, track: { width: 50, height: 30, borderRadius: 15, padding: 3, justifyContent: 'center' }, knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 60 }, square: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '90%', width: '100%', maxWidth: 720, alignSelf: 'center' },
});
