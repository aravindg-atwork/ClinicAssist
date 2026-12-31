import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { addDays, billClosed, byId, dayOf, editBill, fmtDay, inr, saveVisit, setStatus, todays, uid, upsert, visitDue, visitTotal } from '../../lib/logic';
import { prescription, sharePdf } from '../../lib/pdf';
import { SheetForm } from '../../lib/SheetForm';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';
import type { RxItem, Visit } from '../../lib/types';
import { Btn, Card, Chips, DateField, Field, Line, Missing, NoAccess, Row, s, Screen, Section, Sheet, Txt } from '../../lib/ui';
const blank = (): RxItem => ({ id: uid(), name: '', dose: '', days: '', note: '' });
export default function Consult() {
  const { id } = useLocalSearchParams<{ id: string }>(); const { db, me, can, act } = useStore(); const r = useRouter(), c = useTheme();
  const [rx, setRx] = useState<RxItem>(); const [sheet, setSheet] = useState(false); const [extra, setExtra] = useState<{ name: string; price: string }>(); const v = byId(db.visits, id), p = byId(db.patients, v?.patientId);
  if (!can('consult.write')) return <NoAccess title="Consultation" />; if (!v || !p) return <Missing title="Consultation" />;
  // Everything typed here is saved as it is typed.
  const set = (x: Partial<Visit>) => act(d => saveVisit(d, { ...byId(d.visits, id)!, ...x }));
  // After payment, what was charged can only be changed by someone allowed to change paid bills.
  const charge = (treatments: Visit['treatments']) => act(d => editBill(d, id, { treatments }, me!)); const fixed = billClosed(v) && !can('pay.edit');
  const past = db.visits.filter(x => x.patientId === p.id && x.id !== id && x.status === 'done').sort((a, b) => b.createdAt.localeCompare(a.createdAt)); const last = past[0]; const catalog = db.treatments.filter(t => t.active || v.treatments.some(x => x.id === t.id));
  const finish = () => { if (act(d => setStatus(d, id, 'done')).error) return; if (visitDue(v) > 0 && can('pay.collect')) r.replace(`/bill/${id}`); else r.back(); };
  const next = todays(db, v.day).find(x => x.doctorId === v.doctorId && x.status === 'waiting');
  return (
    <Screen title={p.name} right={<Txt v="sub" bold>Token {v.token}</Txt>} footer={v.status === 'done' ? <Btn kind="soft" icon="file-pdf-box" label="Share prescription" onPress={() => sharePdf(prescription(db, v))} /> : <><View style={s.between}><Txt v="sub">{next ? `Next: ${byId(db.patients, next.patientId)?.name}` : 'Nobody waiting after this'}</Txt>{visitTotal(v) > 0 && <Txt bold>{inr(visitTotal(v))}</Txt>}</View><Btn label="Finish consultation" icon="check" onPress={finish} /></>}>
      <Card><Txt v="sub">{[p.code, p.age && `${p.age} yrs`, p.gender, p.blood, v.isNew ? 'First visit' : `${past.length} earlier visit${past.length === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</Txt>{!!p.allergies && <View style={{ backgroundColor: c.badSoft, borderRadius: 12, padding: 12 }}><Txt bold color={c.bad}>Allergies: {p.allergies}</Txt></View>}{!!p.conditions && <Txt v="sub">Conditions: {p.conditions}</Txt>}
        {last && can('patients.history') && <View style={{ gap: 6 }}><Txt v="sub" bold>Last visit, {fmtDay(last.day)}</Txt><Txt v="sub">{[last.diagnosis, last.rx.map(x => x.name).join(', ')].filter(Boolean).join('. ') || 'No notes were written'}</Txt><View style={s.wrap}>{last.rx.length > 0 && !v.rx.length && <Btn small kind="soft" label="Use the same medicines" onPress={() => set({ rx: last.rx.map(x => ({ ...x, id: uid() })) })} />}<Btn small kind="line" label="All visits" onPress={() => r.push(`/patient/${p.id}`)} /></View></View>}</Card>
      <Field label="Complaint" value={v.complaint} onChangeText={complaint => set({ complaint })} multiline /><Field label="Diagnosis" value={v.diagnosis} onChangeText={diagnosis => set({ diagnosis })} />
      <Card pad={false}><Row last icon="clipboard-text-outline" title="Case sheet" sub={`${Object.values(p.sheet).filter(x => x.trim()).length} answers filled`} onPress={() => setSheet(true)} /></Card>
      <Section title="Medicines" right={<Btn small kind="soft" icon="plus" label="Add" onPress={() => setRx(blank())} />}>{v.rx.length ? <Card pad={false}>{v.rx.map((x, i) => <Row key={x.id} last={i === v.rx.length - 1} icon="pill" title={x.name} sub={[x.dose, x.days, x.note].filter(Boolean).join(' · ')} onPress={() => setRx(x)} />)}</Card> : <Txt v="sub">No medicines yet.</Txt>}</Section>
      <Section title="Treatments given" right={fixed ? undefined : <Btn small kind="soft" icon="plus" label="Other" onPress={() => setExtra({ name: '', price: '' })} />}>
        {fixed ? v.treatments.map(t => <Line key={t.id} label={t.name} value={inr(t.price)} />) : catalog.length > 0 && <Chips wrap options={catalog.map(t => ({ v: t.id, label: `${t.name} ${inr(v.treatments.find(x => x.id === t.id)?.price ?? t.price)}` }))} value={v.treatments.map(t => t.id)} onChange={tid => { const t = byId(db.treatments, tid)!; charge(v.treatments.some(x => x.id === tid) ? v.treatments.filter(x => x.id !== tid) : [...v.treatments, { id: t.id, name: t.name, price: t.price }]); }} />}
        {!fixed && v.treatments.filter(t => !byId(db.treatments, t.id)).map(t => <View key={t.id} style={s.between}><Txt style={{ flex: 1 }}>{t.name}, {inr(t.price)}</Txt><Btn small kind="line" label="Remove" onPress={() => charge(v.treatments.filter(x => x.id !== t.id))} /></View>)}
        {!fixed && !catalog.length && !v.treatments.length && <Txt v="sub">Add your usual treatments and prices under More, Treatments, and they’ll show here as buttons.</Txt>}
        <Line label="Consultation fee" value={inr(v.fee)} /></Section>
      <Field label="Advice" value={v.advice} onChangeText={advice => set({ advice })} multiline hint="Printed on the prescription" />
      {can('follow.change') && <Section title="Next visit"><Chips options={[['3', '3 days'], ['7', '1 week'], ['14', '2 weeks'], ['30', '1 month']].map(([k, label]) => ({ v: addDays(v.day, Number(k)), label }))} value={v.followUp} onChange={d => set({ followUp: d === v.followUp ? undefined : d, followDone: false })} /><DateField label="Or choose a date" value={v.followUp} min={addDays(dayOf(), 1)} onChange={d => set({ followUp: d, followDone: false })} /></Section>}
      <Sheet open={!!rx} onClose={() => setRx(undefined)} title="Medicine" footer={rx && <><Btn label="Save medicine" disabled={!rx.name.trim()} onPress={() => { set({ rx: v.rx.some(x => x.id === rx.id) ? v.rx.map(x => x.id === rx.id ? rx : x) : [...v.rx, rx] }); setRx(undefined); }} />{v.rx.some(x => x.id === rx.id) && <Btn small kind="bad" label="Remove" onPress={() => { set({ rx: v.rx.filter(x => x.id !== rx.id) }); setRx(undefined); }} />}</>}>
        {rx && <><Field label="Medicine and strength" value={rx.name} onChangeText={name => setRx({ ...rx, name })} autoFocus /><Field label="Dose" value={rx.dose} onChangeText={dose => setRx({ ...rx, dose })} /><Chips wrap options={['1-0-0', '0-0-1', '1-0-1', '1-1-1', 'When needed']} value={rx.dose} onChange={dose => setRx({ ...rx, dose })} /><Field label="For how long" value={rx.days} onChangeText={days => setRx({ ...rx, days })} /><Chips wrap options={['3 days', '5 days', '7 days', '15 days', '1 month']} value={rx.days} onChange={days => setRx({ ...rx, days })} /><Field label="Note" value={rx.note} onChangeText={note => setRx({ ...rx, note })} /><Chips wrap options={['Before food', 'After food', 'At bedtime']} value={rx.note} onChange={note => setRx({ ...rx, note })} /></>}
      </Sheet>
      <Sheet open={!!extra} onClose={() => setExtra(undefined)} title="Other treatment" footer={extra && <Btn label="Add to bill" disabled={!extra.name.trim()} onPress={() => { charge([...v.treatments, { id: uid(), name: extra.name.trim(), price: Number(extra.price) || 0 }]); setExtra(undefined); }} />}>{extra && <><Field label="Name" value={extra.name} onChangeText={name => setExtra({ ...extra, name })} autoFocus /><Field label="Price" prefix="₹" value={extra.price} onChangeText={x => setExtra({ ...extra, price: x.replace(/[^\d.]/g, '') })} keyboardType="decimal-pad" /></>}</Sheet>
      <Sheet open={sheet} onClose={() => setSheet(false)} title={`Case sheet, ${p.name}`} footer={<Btn label="Done" onPress={() => setSheet(false)} />}><SheetForm value={p.sheet} onChange={x => act(d => upsert(d, 'patients', { ...byId(d.patients, p.id)!, sheet: x }))} /></Sheet>
    </Screen>
  );
}
