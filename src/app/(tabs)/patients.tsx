import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { FlatList, View } from 'react-native';
import { dayOf, fmtDay, todays } from '../../lib/logic';
import { listPdf, sharePdf } from '../../lib/pdf';
import { MenuButton } from '../../lib/SideMenu';
import { useStore } from '../../lib/store';
import { Btn, Card, Chips, Empty, IconBtn, NoAccess, callPhone, Row, s, Screen, Search, Token, Txt } from '../../lib/ui';
type F = 'all' | 'queue' | 'Male' | 'Female' | 'Other' | 'allergy';
export default function Patients() {
  const { db, can } = useStore(); const r = useRouter(); const [q, setQ] = useState(''); const [f, setF] = useState<F>('all');
  if (!can('patients.view')) return <NoAccess title="Patients" />;
  const inQ = new Set(todays(db).filter(v => v.status === 'waiting' || v.status === 'consult').map(v => v.patientId)); const k = q.trim().toLowerCase();
  const list = db.patients.filter(p => (f === 'all' || (f === 'queue' ? inQ.has(p.id) : f === 'allergy' ? !!p.allergies.trim() : p.gender === f)) && (!k || p.name.toLowerCase().includes(k) || p.phone.includes(k) || p.code.toLowerCase().includes(k))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const labels: Record<F, string> = { all: 'All', queue: 'In queue', Male: 'Male', Female: 'Female', Other: 'Other', allergy: 'Allergies' };
  return (
    <Screen tabs scroll={false} back={false} left={<MenuButton />} title="Patients" right={can('patients.add') ? <Btn small kind="soft" icon="plus" label="Add" onPress={() => r.push('/add-patient')} /> : undefined}>
      <View style={{ paddingHorizontal: 16, paddingBottom: 12, gap: 12 }}><Search value={q} onChange={setQ} placeholder="Name, phone or patient ID" /><Chips options={(Object.keys(labels) as F[]).map(v => ({ v, label: labels[v] }))} value={f} onChange={setF} />
        <View style={s.between}><Txt v="sub">{list.length} {list.length === 1 ? 'patient' : 'patients'}</Txt>{!!list.length && <Btn small kind="line" icon="file-pdf-box" label="Share list" onPress={() => sharePdf(listPdf(db, 'Patient list', `${labels[f]} · ${fmtDay(dayOf())}`, ['ID', 'Name', 'Phone', 'Age', 'Gender'], list.map(p => [p.code, p.name, p.phone, p.age, p.gender])))} />}</View></View>
      <FlatList contentInsetAdjustmentBehavior="automatic" data={list} keyExtractor={p => p.id} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, gap: 8 }}
        ListEmptyComponent={<Empty icon="account-search-outline" title={db.patients.length ? 'No one matches' : 'No patients yet'} body={db.patients.length ? 'Try another name or filter.' : 'Patients you add will be listed here.'} />}
        renderItem={({ item: p }) => <Card pad={false}><Row last left={<Token n={p.name[0].toUpperCase()} t={p.allergies ? 'warm' : 'brand'} />} title={p.name} sub={[p.code, p.age && `${p.age} yrs`, p.gender, inQ.has(p.id) && 'in queue'].filter(Boolean).join(' · ')} right={<IconBtn icon="phone-outline" label={`Call ${p.name}`} onPress={() => callPhone(p.phone)} />} onPress={() => r.push(`/patient/${p.id}`)} /></Card>} />
    </Screen>
  );
}
