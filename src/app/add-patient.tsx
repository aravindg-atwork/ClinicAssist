import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { addPatient, aheadOf, byId, checkIn, cleanPhone, doctors, feeFor, fill, fmtTime, onShift, validPhone, waitText, type NewPatient } from '../lib/logic';
import { blankPatient, PatientForm } from '../lib/PatientForm';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { Visit } from '../lib/types';
import { Btn, Card, Chips, Empty, ErrorNote, Field, NoAccess, Row, Screen, Search, Sheet, Token, Txt, whatsapp } from '../lib/ui';

export default function AddPatient() {
  const { patient } = useLocalSearchParams<{ patient?: string }>();
  const { db, me, can, act } = useStore(); const r = useRouter(), c = useTheme(); const docs = doctors(db);
  const [tab, setTab] = useState<'new' | 'old'>(patient ? 'old' : 'new'); const [f, setF] = useState<NewPatient>(blankPatient); const [q, setQ] = useState(''); const [pick, setPick] = useState(patient ?? '');
  const [doc, setDoc] = useState(() => (me?.isDoctor ? me : docs.find(d => onShift(d)) ?? docs[0])?.id ?? ''); const [why, setWhy] = useState('');
  const [tried, setTried] = useState(false); const [err, setErr] = useState(''); const [made, setMade] = useState<Visit>();
  if (!can('patients.add')) return <NoAccess title="Add patient" />;
  const same = validPhone(f.phone) ? db.patients.filter(p => p.phone === cleanPhone(f.phone)) : []; const k = q.trim().toLowerCase();
  const found = db.patients.filter(p => !k || p.name.toLowerCase().includes(k) || p.phone.includes(k) || p.code.toLowerCase().includes(k)).slice(-30).reverse(); const chosen = byId(db.patients, pick);
  const errors = tried ? { name: f.name.trim() ? '' : 'Enter the patient’s name', phone: validPhone(f.phone) ? '' : 'Enter a 10-digit phone number' } : {};
  const ahead = aheadOf(db, doc); const st = db.settings, doctor = byId(db.staff, doc), known = tab === 'old' && db.visits.some(v => v.patientId === pick && v.status !== 'cancelled');
  const straight = st.autoCall && !(st.feeUpfront && feeFor(st, doctor, !known) > 0);
  const go = (queue: boolean) => {
    setErr(''); setTried(true);
    if (tab === 'old' && !chosen) return setErr('Choose a patient');
    const out = act<Visit | null>(d => {
      let next = d, id = pick;
      if (tab === 'new') { const a = addPatient(d, f); if (a.error) return { db: d, error: a.error }; next = a.db; id = a.value!.id; }
      return queue ? checkIn(next, id, doc, why.trim()) : { db: next, value: null };
    }, true);
    if (out.error) return setErr(out.error);
    if (out.value) setMade(out.value); else r.back();
  };
  const mp = byId(db.patients, made?.patientId), place = made ? aheadOf(db, made.doctorId, made.day, made.token) : 0;
  const leave = () => { const v = made!; setMade(undefined); if (db.settings.feeUpfront && v.fee > 0 && can('pay.collect')) r.replace(`/bill/${v.id}`); else r.dismissTo('/queue'); };
  return (
    <Screen title="Add patient" footer={<><ErrorNote text={err} /><Btn label="Add to today’s queue" icon="ticket-confirmation-outline" onPress={() => go(true)} disabled={!docs.length} />{tab === 'new' && <Btn small kind="line" label="Save without a token" onPress={() => go(false)} />}</>}>
      <Chips options={[{ v: 'new', label: 'New patient' }, { v: 'old', label: 'Been here before' }]} value={tab} onChange={v => { setTab(v); setErr(''); setTried(false); }} />
      {tab === 'new' ? <>
        <PatientForm f={f} set={p => { setF({ ...f, ...p }); setErr(''); }} errors={errors} />
        {same.length > 0 && <Card pad={false}><View style={{ padding: 14, paddingBottom: 4 }}><Txt bold>Already registered with this number</Txt><Txt v="small">Tap a name to use their record. Family members can share a number.</Txt></View>{same.map((p, i) => <Row key={p.id} last={i === same.length - 1} left={<Token n={p.name[0].toUpperCase()} size={38} />} title={p.name} sub={p.code} onPress={() => { setPick(p.id); setTab('old'); }} />)}</Card>}
      </> : chosen ? <Card pad={false}><Row last left={<Token n={chosen.name[0].toUpperCase()} />} title={chosen.name} sub={`${chosen.code} · ${chosen.phone}`} right={<Btn small kind="line" label="Change" onPress={() => setPick('')} />} /></Card>
        : <><Search value={q} onChange={setQ} placeholder="Name, phone or patient ID" />{found.length ? <Card pad={false}>{found.map((p, i) => <Row key={p.id} last={i === found.length - 1} left={<Token n={p.name[0].toUpperCase()} size={38} />} title={p.name} sub={`${p.code} · ${p.phone}`} onPress={() => { setPick(p.id); setErr(''); }} />)}</Card> : <Empty icon="account-search-outline" title="No one matches" />}</>}
      <Field label="Reason for visit" value={why} onChangeText={setWhy} />
      {docs.length ? <Card><Chips wrap label="Doctor" options={docs.map(d => ({ v: d.id, label: d.name + (onShift(d) ? '' : ' (off shift)') }))} value={doc} onChange={setDoc} /><Txt v="sub" bold color={c.brandText}>{ahead ? `${ahead} ahead, ${waitText(ahead, db.settings.waitMins)}` : straight ? 'No wait. They’ll go straight in.' : 'No wait. They’ll be next.'}</Txt></Card>
        : <Card><Txt bold>No doctor yet</Txt><Txt v="sub">Add a doctor before giving tokens.</Txt>{can('staff.edit') && <Btn small label="Add a doctor" onPress={() => r.push('/staff-edit?doctor=1')} />}</Card>}
      <Sheet open={!!made} onClose={leave} title={made?.status === 'consult' ? 'Going straight in' : 'In the queue'} footer={<Btn label={db.settings.feeUpfront && made && made.fee > 0 && can('pay.collect') ? 'Collect the fee' : 'Go to queue'} onPress={leave} />}>
        {made && mp && <View style={{ alignItems: 'center', gap: 6 }}><Txt v="sub">Token</Txt><Txt style={{ fontSize: 72, fontWeight: '800', letterSpacing: -3 }} color={c.brandText}>{made.token}</Txt><Txt v="head">{mp.name}</Txt><Txt v="sub">{mp.code} · {made.status === 'consult' ? 'With the doctor now' : waitText(place, db.settings.waitMins)}</Txt>
          <Btn style={{ marginTop: 12 }} kind="soft" icon="whatsapp" label="Send token on WhatsApp" onPress={() => whatsapp(mp.phone, fill(db.settings.wa.token, { patient: mp.name, clinic: db.settings.clinicName, token: String(made.token), wait: waitText(place, db.settings.waitMins), time: fmtTime(new Date(Date.now() + place * db.settings.waitMins * 60000)), phone: db.settings.phone }))} /></View>}
      </Sheet>
    </Screen>
  );
}
