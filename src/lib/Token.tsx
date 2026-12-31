import React from 'react';
import { Text, View } from 'react-native';
import { num } from './type';
import { useTheme } from './theme';
import { Card, Txt } from './ui';

// The numbered paper token is what every patient is handed, so it is how the queue looks here too.
const Perforation = ({ color, down }: { color: string; down?: boolean }) => <View style={[{ overflow: 'hidden' }, down ? { alignSelf: 'stretch', width: 2 } : { height: 2 }]}><View style={{ position: 'absolute', top: 0, left: 0, flexDirection: down ? 'column' : 'row', gap: 5 }}>{Array.from({ length: 70 }, (_, k) => <View key={k} style={{ width: down ? 2 : 6, height: down ? 6 : 2, borderRadius: 1, backgroundColor: color }} />)}</View></View>;

/** The large ticket: a number, who it belongs to, and below the tear line, what to do next. */
export function Ticket({ n, label, title, sub, children }: { n?: number; label: string; title: string; sub?: string; children?: React.ReactNode }) {
  const c = useTheme(); const hole = (side: 'left' | 'right') => <View style={{ position: 'absolute', [side]: -10, top: -9, width: 20, height: 20, borderRadius: 10, backgroundColor: c.bg }} />;
  return <View style={{ backgroundColor: c.hero, borderRadius: 20, overflow: 'hidden' }}>
    <View style={{ padding: 20, flexDirection: 'row', alignItems: 'center', gap: 18 }}>
      {n !== undefined && <Text maxFontSizeMultiplier={1.3} accessibilityLabel={`Token ${n}`} style={[num.big, { color: c.onHero }]}>{n}</Text>}
      <View style={{ flex: 1, gap: 2 }}><Txt v="sub" bold color={c.heroSub}>{label}</Txt><Txt v="title" color={c.onHero} lines={2}>{title}</Txt>{!!sub && <Txt v="sub" color={c.heroSub} lines={2}>{sub}</Txt>}</View>
    </View>
    {children && <><View><View style={{ marginHorizontal: 16 }}><Perforation color={c.heroLine} /></View>{hole('left')}{hole('right')}</View><View style={{ padding: 16 }}>{children}</View></>}
  </View>;
}
/** One person in the queue: their number on the stub, everything else beside it. */
export function TokenCard({ n, quiet, children }: { n: number; quiet?: boolean; children: React.ReactNode }) {
  const c = useTheme();
  return <Card pad={false} style={{ flexDirection: 'row' }}><View style={{ width: 68, alignItems: 'center', justifyContent: 'center', backgroundColor: quiet ? c.raised : c.brandSoft }}><Text maxFontSizeMultiplier={1.3} accessibilityLabel={`Token ${n}`} style={[num.stub, { color: quiet ? c.sub : c.brandText }]}>{n}</Text></View><Perforation down color={c.line} /><View style={{ flex: 1, minWidth: 0, padding: 14, gap: 10 }}>{children}</View></Card>;
}
/** How far through the day the clinic is. */
export function DayBar({ parts }: { parts: { label: string; n: number; t: 'goldBar' | 'brand' | 'faint' }[] }) {
  const c = useTheme(), total = parts.reduce((a, p) => a + p.n, 0);
  return <View style={{ gap: 12 }}>
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', gap: 3, height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: total ? undefined : c.line }}>{parts.filter(p => p.n).map(p => <View key={p.label} style={{ flex: p.n, backgroundColor: c[p.t] }} />)}</View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>{parts.map(p => <View key={p.label}><Text maxFontSizeMultiplier={1.4} style={[num.mid, { color: c.text }]}>{p.n}</Text><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: c[p.t] }} /><Txt v="small">{p.label}</Txt></View></View>)}</View>
  </View>;
}
