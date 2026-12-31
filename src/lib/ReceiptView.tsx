import * as Clipboard from 'expo-clipboard';
import React from 'react';
import { Image, View } from 'react-native';
import { fmtDay, inr } from './logic';
import { billText, type Bill } from './receipt';
import { toast, useStore } from './store';
import { useTheme } from './theme';
import { Btn, Card, Line, Tag, Txt, whatsapp } from './ui';

/** The receipt as the patient sees it, with ways to send it. */
export function Receipt({ b, onPdf }: { b: Bill; onPdf: () => void }) {
  const { db } = useStore(); const c = useTheme(), st = db.settings;
  const copy = async () => { try { await Clipboard.setStringAsync(billText(db, b)); toast('Receipt copied'); } catch { toast('The receipt couldn’t be copied', true); } };
  return <>
    <Card pad={false}>
      <View style={{ backgroundColor: c.hero, padding: 16, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        {b.logo && <Image accessibilityLabel="Logo" source={{ uri: b.logo }} resizeMode="contain" style={{ width: 48, height: 48, borderRadius: 10, backgroundColor: '#fff' }} />}
        <View style={{ flex: 1 }}><Txt v="head" color={c.onHero}>{st.clinicName}</Txt>{!!(st.address || st.phone) && <Txt v="small" color={c.heroSub}>{[st.address, st.phone].filter(Boolean).join(' · ')}</Txt>}</View>
        <Tag label={b.state} t={b.state === 'Paid' ? 'good' : 'warm'} />
      </View>
      <View style={{ padding: 16, gap: 10 }}>
        <View><Txt v="head">{b.name}</Txt><Txt v="sub">{[b.info, b.phone].filter(Boolean).join(' · ')}</Txt></View>
        <Line label="Receipt" value={b.no} /><Line label="Date" value={fmtDay(b.day)} />{b.doctor && <Line label="Seen by" value={b.doctor} />}
        <View style={{ height: 1, backgroundColor: c.line }} />
        {b.items.map(([k, v], n) => <Line key={n} label={k} value={inr(v)} />)}{!b.items.length && <Txt v="sub">Nothing was charged.</Txt>}
        <View style={{ height: 1, backgroundColor: c.line }} />
        {b.sums.map(([k, v], n) => <Line key={n} label={k} value={inr(v)} />)}
        <Line bold label="Total" value={inr(b.total)} />{b.paid.map(([k, v], n) => <Line key={n} label={k} value={inr(v)} color={c.good} />)}{b.due > 0 && <Line bold label="Still to pay" value={inr(b.due)} color={c.warm} />}
        {!!b.note && <Txt v="sub">{b.note}</Txt>}<Txt v="small">{st.pdf.footer}</Txt>
      </View>
    </Card>
    <View style={{ flexDirection: 'row', gap: 8 }}><Btn style={{ flex: 1 }} kind="line" icon="content-copy" label="Copy" onPress={copy} /><Btn style={{ flex: 1 }} kind="soft" icon="whatsapp" label="WhatsApp" onPress={() => whatsapp(b.phone, billText(db, b))} /></View>
    <Btn kind="line" icon="file-pdf-box" label="Share as PDF" onPress={onPdf} />
  </>;
}
