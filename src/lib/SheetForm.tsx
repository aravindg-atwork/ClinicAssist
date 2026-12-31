import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { filled, painWord, readLabs, sectionsFor, writeLabs, type Lab, type SheetField } from './sheet';
import { useStore } from './store';
import { tone, useTheme } from './theme';
import { Btn, Card, Chips, Field, Icon, IconBtn, Row, s as st, Txt } from './ui';
type V = Record<string, string>;
function Labs({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const c = useTheme(), rows = readLabs(value), up = (n: number, x: Partial<Lab>) => onChange(writeLabs(rows.map((r, i) => i === n ? { ...r, ...x } : r)));
  return <View style={{ gap: 10 }}><View style={st.between}><Txt v="sub" bold>Lab results</Txt><Btn small kind="soft" icon="plus" label="Add a test" onPress={() => onChange(writeLabs([...rows, { test: '', result: '', date: '' }]))} /></View>
    {rows.map((r, n) => <View key={n} style={{ borderWidth: 1, borderColor: c.line, borderRadius: 14, padding: 12, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}><Field style={{ flex: 1 }} label="Test" value={r.test} onChangeText={test => up(n, { test })} /><IconBtn icon="trash-can-outline" label={`Remove ${r.test || 'this test'}`} onPress={() => onChange(writeLabs(rows.filter((_, i) => i !== n)))} /></View>
      <View style={{ flexDirection: 'row', gap: 10 }}><Field style={{ flex: 1 }} label="Result" value={r.result} onChangeText={result => up(n, { result })} /><Field style={{ flex: 1 }} label="Date" value={r.date} onChangeText={date => up(n, { date })} /></View></View>)}
    {!rows.length && <Txt v="small">No tests added.</Txt>}</View>;
}
const painTone = (n: number) => n === 0 ? 'good' : n <= 3 ? 'good' : n <= 6 ? 'gold' : n <= 8 ? 'warm' : 'bad';
function Pain({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const c = useTheme();
  return <View style={{ gap: 8 }}><View style={st.between}><Txt v="sub" bold>{label}</Txt><Txt v="sub" bold color={value ? tone(c, painTone(Number(value)))[1] : undefined}>{value ? `${value}, ${painWord(Number(value)).toLowerCase()}` : 'Not rated'}</Txt></View>
    <View style={st.wrap}>{Array.from({ length: 11 }, (_, n) => { const [bg, fg] = tone(c, painTone(n)), on = value === String(n); return <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${n}, ${painWord(n)}`} aria-selected={on} onPress={() => onChange(on ? '' : String(n))} style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? fg : bg }}><Text style={{ fontSize: 16, fontWeight: '700', color: on ? c.card : fg }}>{n}</Text></Pressable>; })}</View><Txt v="small">0 is no pain, 10 is the worst pain</Txt></View>;
}
export function SheetForm({ value, onChange }: { value: V; onChange: (v: V) => void }) {
  const { db } = useStore(); const c = useTheme(); const [open, setOpen] = useState('');
  const set = (k: string, v: string) => { const n = { ...value }; if (v) n[k] = v; else delete n[k]; onChange(n); };
  const field = (f: SheetField) => {
    const v = value[f.key] ?? '';
    if (f.kind === 'one') return <Chips key={f.key} wrap label={f.label} options={f.options!} value={v} onChange={x => set(f.key, x === v ? '' : x)} />;
    if (f.kind === 'many') { const on = v ? v.split(', ') : []; return <Chips key={f.key} wrap label={f.label} options={f.options!} value={on} onChange={x => set(f.key, (on.includes(x) ? on.filter(y => y !== x) : [...on, x]).join(', '))} />; }
    if (f.kind === 'pain') return <Pain key={f.key} label={f.label} value={v} onChange={x => set(f.key, x)} />;
    if (f.kind === 'labs') return <Labs key={f.key} value={v} onChange={x => set(f.key, x)} />;
    return <Field key={f.key} label={f.label} value={v} onChangeText={x => set(f.key, x)} multiline={f.kind === 'long'} />;
  };
  return <View style={{ gap: 8 }}>{sectionsFor(db.settings).map(sec => {
    const fields = sec.groups.flatMap(g => g.fields), n = fields.filter(f => filled(value[f.key])).length, on = open === sec.id, normals = fields.filter(f => f.normal);
    return <Card key={sec.id} pad={false}><Row last title={sec.title} sub={n ? `${n} filled` : 'Empty'} icon={sec.icon} t={n ? 'good' : 'brand'} right={<Icon name={on ? 'chevron-up' : 'chevron-down'} />} onPress={() => setOpen(on ? '' : sec.id)} />
      {on && <View style={{ padding: 16, paddingTop: 12, gap: 16, borderTopWidth: 1, borderColor: c.line }}>
        {!!normals.length && <Btn small kind="soft" icon="check-all" label="Fill empty ones as normal" onPress={() => onChange({ ...Object.fromEntries(normals.map(f => [f.key, f.normal!])), ...value })} />}
        {sec.groups.map((g, i) => <View key={i} style={{ gap: 12 }}>{g.title && <Txt bold color={c.brandText}>{g.title}</Txt>}{g.fields.map(field)}</View>)}
        <Btn small kind="line" label={`Close ${sec.title.toLowerCase()}`} onPress={() => setOpen('')} />
      </View>}</Card>;
  })}</View>;
}
