import React, { useState } from 'react';
import { View } from 'react-native';
import { sectionsFor, type SheetField } from './sheet';
import { useStore } from './store';
import { useTheme } from './theme';
import { Btn, Card, Chips, Field, Icon, Row, Txt } from './ui';
type V = Record<string, string>;
export function SheetForm({ value, onChange }: { value: V; onChange: (v: V) => void }) {
  const { db } = useStore(); const c = useTheme(); const [open, setOpen] = useState('');
  const set = (k: string, v: string) => { const n = { ...value }; if (v) n[k] = v; else delete n[k]; onChange(n); };
  const field = (f: SheetField) => {
    const v = value[f.key] ?? '';
    if (f.kind === 'one') return <Chips key={f.key} wrap label={f.label} options={f.options!} value={v} onChange={x => set(f.key, x === v ? '' : x)} />;
    if (f.kind === 'many') { const on = v ? v.split(', ') : []; return <Chips key={f.key} wrap label={f.label} options={f.options!} value={on} onChange={x => set(f.key, (on.includes(x) ? on.filter(y => y !== x) : [...on, x]).join(', '))} />; }
    if (f.kind === 'pain') return <View key={f.key} style={{ gap: 6 }}><Chips wrap label={f.label} options={Array.from({ length: 11 }, (_, i) => String(i))} value={v} onChange={x => set(f.key, x === v ? '' : x)} /><Txt v="small">0 is no pain, 10 is the worst pain</Txt></View>;
    return <Field key={f.key} label={f.label} value={v} onChangeText={x => set(f.key, x)} multiline={f.kind === 'long'} />;
  };
  return <View style={{ gap: 8 }}>{sectionsFor(db.settings).map(sec => {
    const fields = sec.groups.flatMap(g => g.fields), n = fields.filter(f => value[f.key]).length, on = open === sec.id, normals = fields.filter(f => f.normal);
    return <Card key={sec.id} pad={false}><Row last title={sec.title} sub={n ? `${n} filled` : 'Empty'} icon={sec.icon} t={n ? 'good' : 'brand'} right={<Icon name={on ? 'chevron-up' : 'chevron-down'} />} onPress={() => setOpen(on ? '' : sec.id)} />
      {on && <View style={{ padding: 16, paddingTop: 12, gap: 16, borderTopWidth: 1, borderColor: c.line }}>
        {!!normals.length && <Btn small kind="soft" icon="check-all" label="Fill empty ones as normal" onPress={() => onChange({ ...Object.fromEntries(normals.map(f => [f.key, f.normal!])), ...value })} />}
        {sec.groups.map((g, i) => <View key={i} style={{ gap: 12 }}>{g.title && <Txt bold color={c.brandText}>{g.title}</Txt>}{g.fields.map(field)}</View>)}
        <Btn small kind="line" label={`Close ${sec.title.toLowerCase()}`} onPress={() => setOpen('')} />
      </View>}</Card>;
  })}</View>;
}
