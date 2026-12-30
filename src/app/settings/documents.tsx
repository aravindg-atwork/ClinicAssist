import React from 'react';
import { Pressable, View } from 'react-native';
import { SHEET } from '../../lib/sheet';
import { useTheme } from '../../lib/theme';
import { useSettings } from '../../lib/useSettings';
import { Card, Chips, Field, Icon, NoAccess, Screen, Section, Toggle, Txt } from '../../lib/ui';
const C = [['#0F766E', 'Teal'], ['#1D4E89', 'Blue'], ['#7A3E9D', 'Purple'], ['#A63D40', 'Red'], ['#8A5A00', 'Amber'], ['#333333', 'Black']];
export default function Documents() {
  const { s, set, can } = useSettings(); const c = useTheme(); if (!can('clinic.edit')) return <NoAccess title="Case sheet and PDFs" />; const pdf = (x: Partial<typeof s.pdf>) => set({ pdf: { ...s.pdf, ...x } });
  return <Screen title="Case sheet and PDFs"><Section title="Case sheet"><Chips options={[{ v: 'naturopathy', label: 'Naturopathy' }, { v: 'general', label: 'General' }]} value={s.sheetTemplate} onChange={sheetTemplate => set({ sheetTemplate })} /><Card>{SHEET.filter(x => !x.naturopathy || s.sheetTemplate === 'naturopathy').map(x => <Toggle key={x.id} label={x.title} value={!s.sheetOff.includes(x.id)} onChange={on => set({ sheetOff: on ? s.sheetOff.filter(y => y !== x.id) : [...s.sheetOff, x.id] })} />)}</Card><Txt v="small">Hidden sections keep any answers already filled in.</Txt></Section>
    <Section title="Receipts and prescriptions"><Card><Toggle label="Clinic heading" note="Switch off if you print on letterhead" value={s.pdf.showHeader} onChange={showHeader => pdf({ showHeader })} /><Toggle label="Doctor’s name on receipts" value={s.pdf.showDoctor} onChange={showDoctor => pdf({ showDoctor })} /><Txt v="sub" bold>Colour</Txt><View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>{C.map(([h, n]) => <Pressable key={h} accessibilityRole="button" accessibilityLabel={n} aria-selected={s.pdf.color === h} onPress={() => pdf({ color: h })} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: h, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.line }}>{s.pdf.color === h && <Icon name="check" color="#fff" />}</Pressable>)}</View></Card><Field label="Line at the bottom" value={s.pdf.footer} onChangeText={footer => pdf({ footer })} multiline /></Section></Screen>;
}
