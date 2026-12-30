import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { inr, report } from '../lib/logic';
import { listPdf, sharePdf } from '../lib/pdf';
import { PeriodPicker, pickRange, rangeText, startPick } from '../lib/PeriodPicker';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { PayMode } from '../lib/types';
import { Btn, Card, Line, NoAccess, s, Screen, Section, Stat, Txt } from '../lib/ui';
export default function Reports() {
  const { db, can } = useStore(); const c = useTheme(), r = useRouter(); const [pk, setPk] = useState(startPick('month')); if (!can('reports.view')) return <NoAccess title="Reports" />;
  const x = report(db, pickRange(pk)), modes = (Object.keys(x.modes) as PayMode[]).filter(m => x.modes[m] > 0);
  const pdf = () => sharePdf(listPdf(db, 'Clinic report', rangeText(pk), ['', ''], [['Collected', inr(x.total)], ['From visits', inr(x.visitMoney)], ['From products', inr(x.saleMoney)], ...modes.map(m => [`By ${m}`, inr(x.modes[m])]), ['Still to collect', inr(x.pending)], ['Discounts', inr(x.discounts)], ['Visits', x.visits.length], ['Patients', x.patients], ['New patients', x.newPatients], ['Returning patients', x.returning], ['Follow-ups due', x.followDue], ['Follow-ups done', x.followDone]], [1]));
  return <Screen title="Reports" right={<Btn small kind="soft" icon="file-pdf-box" label="Share" onPress={pdf} />}><PeriodPicker value={pk} onChange={setPk} />
    <View style={{ backgroundColor: c.hero, borderRadius: 24, padding: 20, gap: 4 }}><Txt v="sub" bold color={c.heroSub}>Collected</Txt><Txt color={c.onHero} style={{ fontSize: 38, fontWeight: '800', letterSpacing: -1 }}>{inr(x.total)}</Txt><Txt v="sub" color={c.heroSub}>{inr(x.visitMoney)} from visits, {inr(x.saleMoney)} from products</Txt></View>
    <View style={s.wrap}><Stat label="Still to collect" value={inr(x.pending)} t="warm" /><Stat label="Discounts given" value={inr(x.discounts)} /><Stat label="New patients" value={x.newPatients} t="brand" /><Stat label="Returning patients" value={x.returning} /><Stat label="Follow-ups due" value={x.followDue} t="gold" /><Stat label="Follow-ups done" value={x.followDone} t="good" /></View>
    <Section title="How people paid">{modes.length ? <Card>{modes.map(m => <View key={m} style={{ gap: 6 }}><Line label={m} value={`${inr(x.modes[m])} · ${Math.round(x.modes[m] / x.total * 100)}%`} /><View style={{ height: 8, borderRadius: 4, backgroundColor: c.line }}><View style={{ height: 8, borderRadius: 4, backgroundColor: c.brand, width: `${x.modes[m] / x.total * 100}%` }} /></View></View>)}</Card> : <Txt v="sub">No payments in this period.</Txt>}</Section>
    <Section title="Products sold">{x.top.length ? <Card>{x.top.map(t => <Line key={t.name} label={`${t.name}, ${t.qty} sold`} value={inr(t.amount)} />)}<Line bold label="Profit after cost" value={inr(x.profit)} /></Card> : <Txt v="sub">No products sold in this period.</Txt>}</Section>
    <Btn kind="line" icon="calendar-text-outline" label="See it day by day" onPress={() => r.push('/day-report')} /></Screen>;
}
