import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { byId, cleanPhone, deletePatient, fill, fmtDay, inr, owes, upsert, validPhone, visitDue, visitTotal, type NewPatient } from '../../lib/logic';
import { PatientForm } from '../../lib/PatientForm';
import { caseSheet, prescription, sharePdf } from '../../lib/pdf';
import { dropPhotos } from '../../lib/photos';
import { SheetForm } from '../../lib/SheetForm';
import { toast, useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';
import { Btn, callPhone, Card, confirm, Empty, Line, Missing, NoAccess, s, Screen, Section, Segments, Sheet, Tag, Txt, whatsapp } from '../../lib/ui';
export default function PatientPage() {
  const { id } = useLocalSearchParams<{ id: string }>(); const { db, can, act } = useStore(); const r = useRouter(), c = useTheme();
  const [tab, setTab] = useState<'visits' | 'sheet' | 'details'>(can('patients.history') ? 'visits' : 'details'); const [edit, setEdit] = useState<NewPatient>(); const p = byId(db.patients, id);
  if (!can('patients.view')) return <NoAccess title="Patient" />; if (!p) return <Missing title="Patient" />;
  const visits = db.visits.filter(v => v.patientId === id && v.status !== 'cancelled').sort((a, b) => b.createdAt.localeCompare(a.createdAt)); const due = visits.filter(v => owes(db, v)).reduce((a, v) => a + visitDue(v), 0);
  const save = () => { if (!edit!.name.trim() || !validPhone(edit!.phone)) return; act(d => upsert(d, 'patients', { ...byId(d.patients, id)!, ...edit!, name: edit!.name.trim(), phone: cleanPhone(edit!.phone) })); setEdit(undefined); toast('Details saved'); };
  const tabs = [...(can('patients.history') ? [{ v: 'visits' as const, label: `Visits ${visits.length}` }, { v: 'sheet' as const, label: 'Case sheet' }] : []), { v: 'details' as const, label: 'Details' }];
  return (
    <Screen title={p.name} footer={can('patients.add') ? <Btn label="Add to today’s queue" icon="ticket-confirmation-outline" onPress={() => r.push(`/add-patient?patient=${id}`)} /> : undefined}>
      <Card><Txt v="sub">{[p.code, p.age && `${p.age} yrs`, p.gender, p.blood].filter(Boolean).join(' · ')}</Txt>
        {!!p.allergies && <View style={{ backgroundColor: c.badSoft, borderRadius: 12, padding: 12 }}><Txt v="sub" bold color={c.bad}>Allergies: {p.allergies}</Txt></View>}{!!p.conditions && <Txt v="sub">Conditions: {p.conditions}</Txt>}{due > 0 && can('pay.view') && <Txt bold color={c.warm}>{inr(due)} still to pay</Txt>}
        <View style={s.wrap}><Btn small kind="soft" icon="phone-outline" label="Call" onPress={() => callPhone(p.phone)} /><Btn small kind="soft" icon="whatsapp" label="WhatsApp" onPress={() => whatsapp(p.phone, fill(db.settings.wa.general, { patient: p.name, clinic: db.settings.clinicName, phone: db.settings.phone }))} />{can('patients.edit') && <Btn small kind="line" icon="pencil-outline" label="Edit" onPress={() => setEdit({ ...p })} />}</View></Card>
      <Segments options={tabs} value={tab} onChange={setTab} />
      {tab === 'visits' && (visits.length ? visits.map(v => <Card key={v.id}><View style={s.between}><Txt bold>{fmtDay(v.day)}</Txt><Tag label={v.status === 'done' ? 'Done' : v.status === 'consult' ? 'With doctor' : `Token ${v.token}`} t={v.status === 'done' ? 'good' : 'gold'} /></View>
        <Txt v="small">{byId(db.staff, v.doctorId)?.name}</Txt>{!!v.complaint && <Txt v="sub">{v.complaint}</Txt>}{!!v.diagnosis && <Txt v="sub" bold>{v.diagnosis}</Txt>}{v.rx.map(x => <Txt key={x.id} v="sub">{[x.name, x.dose, x.days].filter(Boolean).join(', ')}</Txt>)}{v.treatments.length > 0 && <Txt v="sub">Treatments: {v.treatments.map(t => t.name).join(', ')}</Txt>}{can('pay.view') && visitTotal(v) > 0 && <Line label="Bill" value={inr(visitTotal(v)) + (visitDue(v) ? `, ${inr(visitDue(v))} due` : ', paid')} />}
        <View style={s.wrap}>{can('consult.write') && v.status !== 'waiting' && <Btn small kind="line" label="Open notes" onPress={() => r.push(`/consult/${v.id}`)} />}{(v.rx.length > 0 || !!v.advice || !!v.diagnosis) && <Btn small kind="line" icon="file-pdf-box" label="Prescription" onPress={() => sharePdf(prescription(db, v))} />}{can('pay.view') && v.status === 'done' && <Btn small kind="line" label="Bill" onPress={() => r.push(`/bill/${v.id}`)} />}</View></Card>) : <Empty icon="calendar-blank-outline" title="No visits yet" />)}
      {tab === 'sheet' && <Section title="Case sheet" right={<Btn small kind="line" icon="file-pdf-box" label="Share" onPress={() => sharePdf(caseSheet(db, p))} />}>{can('consult.write') || can('patients.edit') ? <SheetForm value={p.sheet} onChange={sheet => act(d => upsert(d, 'patients', { ...byId(d.patients, id)!, sheet }))} /> : <Txt v="sub">Your role can read this through Share, but not change it.</Txt>}</Section>}
      {tab === 'details' && <><Card><Line label="Phone" value={p.phone} /><Line label="Address" value={p.address || 'Not given'} /><Line label="Emergency contact" value={[p.emName, p.emPhone].filter(Boolean).join(', ') || 'Not given'} /></Card>{can('patients.delete') && <Btn kind="bad" label="Delete patient" onPress={() => confirm(`Delete ${p.name}?`, 'Their details, case sheet and visits will be deleted.', 'Delete', () => { const pics = visits.flatMap(v => v.photos ?? []); if (!act(d => deletePatient(d, id)).error) { dropPhotos(pics); r.back(); } })} />}</>}
      <Sheet open={!!edit} onClose={() => setEdit(undefined)} title="Edit details" footer={<Btn label="Save" onPress={save} />}>{edit && <PatientForm startOpen sheet={false} f={edit} set={x => setEdit({ ...edit, ...x })} errors={{ name: edit.name.trim() ? '' : 'Enter the patient’s name', phone: validPhone(edit.phone) ? '' : 'Enter a 10-digit phone number' }} />}</Sheet>
    </Screen>
  );
}
