import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { startVisit } from '../../lib/flow';
import { aheadOf, byId, dayOf, doctors, fill, fmtTime, owes, setStatus, waitText } from '../../lib/logic';
import { MenuButton } from '../../lib/SideMenu';
import { useStore } from '../../lib/store';
import { DayBar, TokenCard } from '../../lib/Token';
import type { Visit } from '../../lib/types';
import { Btn, callPhone, Card, Chips, confirm, Empty, IconBtn, NoAccess, s, Screen, Tag, Txt, whatsapp } from '../../lib/ui';

export default function Queue() {
  const { db, me, can, act } = useStore(); const r = useRouter(); const docs = doctors(db);
  const [f, setF] = useState<'open' | 'waiting' | 'consult' | 'done' | 'cancelled'>('open'); const [doc, setDoc] = useState(me?.isDoctor && docs.length > 1 ? me.id : 'all');
  if (!can('queue.view')) return <NoAccess title="Queue" />;
  const day = dayOf(), all = db.visits.filter(v => v.day === day && (doc === 'all' || v.doctorId === doc)).sort((a, b) => a.token - b.token);
  const is = (k: typeof f, v: Visit) => k === 'open' ? v.status === 'waiting' || v.status === 'consult' : v.status === k;
  const n = (k: typeof f) => all.filter(v => is(k, v)).length; const list = all.filter(v => is(f, v)).sort((a, b) => Number(b.status === 'consult') - Number(a.status === 'consult') || a.token - b.token);
  const change = (id: string, st: Visit['status']) => act(d => setStatus(d, id, st));
  const add = can('patients.add') && <Btn label="Add patient to queue" icon="account-plus-outline" onPress={() => r.push('/add-patient')} />;
  return (
    <Screen tabs back={false} left={<MenuButton />} title="Queue" right={can('patients.add') ? <Btn small kind="soft" icon="plus" label="Add" onPress={() => r.push('/add-patient')} /> : undefined}>
      <Card><DayBar parts={[{ label: 'Done', n: n('done'), t: 'faint' }, { label: 'With doctor', n: n('consult'), t: 'brand' }, { label: 'Waiting', n: n('waiting'), t: 'goldBar' }]} /></Card>
      <Chips options={[{ v: 'open', label: `Now ${n('open')}` }, { v: 'waiting', label: `Waiting ${n('waiting')}` }, { v: 'consult', label: `With doctor ${n('consult')}` }, { v: 'done', label: `Done ${n('done')}` }, { v: 'cancelled', label: `Cancelled ${n('cancelled')}` }]} value={f} onChange={setF} />
      {docs.length > 1 && <Chips options={[...(me?.isDoctor ? [{ v: me.id, label: 'Me' }] : []), { v: 'all', label: 'All doctors' }, ...docs.filter(d => d.id !== me?.id).map(d => ({ v: d.id, label: d.name }))]} value={doc} onChange={setDoc} />}
      {!list.length && <Empty icon="sofa-outline" title={f === 'open' || f === 'waiting' ? 'Nobody is waiting' : f === 'consult' ? 'No one is with a doctor' : f === 'done' ? 'No one seen yet today' : 'Nothing cancelled today'} action={f === 'open' || f === 'waiting' ? add || undefined : undefined} />}
      {list.map(v => {
        const p = byId(db.patients, v.patientId), d = byId(db.staff, v.doctorId), ahead = aheadOf(db, v.doctorId, day, v.token);
        const msg = () => fill(db.settings.wa.token, { patient: p!.name, clinic: db.settings.clinicName, token: String(v.token), wait: waitText(ahead, db.settings.waitMins), time: fmtTime(new Date(Date.now() + ahead * db.settings.waitMins * 60000)), phone: db.settings.phone });
        return <TokenCard key={v.id} n={v.token} quiet={v.status === 'done' || v.status === 'cancelled'}>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
            <View style={{ flex: 1, gap: 4 }}><Txt bold>{p?.name ?? 'Deleted patient'}</Txt><Txt v="small">{[p?.age && `${p.age} yrs`, p?.gender, docs.length > 1 && d?.name].filter(Boolean).join(' · ')}</Txt>
            {v.status === 'consult' ? <Tag label="With doctor" t="brand" /> : v.status === 'waiting' ? <Tag label={waitText(ahead, db.settings.waitMins)} t="gold" /> : v.status === 'done' ? <Tag label={owes(db, v) ? 'Payment due' : 'Done'} t={owes(db, v) ? 'warm' : 'good'} /> : <Tag label="Cancelled" />}</View>
            {p && <View style={{ flexDirection: 'row', marginTop: -8, marginRight: -8 }}><IconBtn icon="phone-outline" label={`Call ${p.name}`} onPress={() => callPhone(p.phone)} />{v.status === 'waiting' && <IconBtn icon="whatsapp" label={`WhatsApp token to ${p.name}`} onPress={() => whatsapp(p.phone, msg())} />}</View>}</View>
          {!!p?.allergies && <Txt v="small" bold>Allergies: {p.allergies}</Txt>}
          <View style={s.wrap}>
            {v.status === 'waiting' && can('queue.change') && <Btn small label="Call in" icon="bullhorn-outline" onPress={() => startVisit(act, r, v.id, can('consult.write'))} />}
            {v.status === 'consult' && can('consult.write') && <Btn small label="Continue" icon="stethoscope" onPress={() => r.push(`/consult/${v.id}`)} />}
            {v.status === 'consult' && can('queue.change') && <Btn small kind="line" label="Mark done" onPress={() => change(v.id, 'done')} />}
            {v.status === 'consult' && can('queue.change') && <Btn small kind="line" label="Back to waiting" onPress={() => change(v.id, 'waiting')} />}
            {owes(db, v) && can('pay.collect') && <Btn small kind={v.status === 'done' ? 'main' : 'soft'} label="Collect" icon="cash-plus" onPress={() => r.push(`/bill/${v.id}`)} />}
            {v.status === 'done' && !owes(db, v) && can('pay.view') && <Btn small kind="soft" label="Bill" onPress={() => r.push(`/bill/${v.id}`)} />}
            {v.status === 'cancelled' && can('queue.change') && <Btn small kind="line" label="Put back in queue" onPress={() => change(v.id, 'waiting')} />}
            {v.status === 'waiting' && can('queue.change') && <Btn small kind="line" label="Cancel" onPress={() => confirm(`Cancel token ${v.token}?`, `${p?.name} will leave today’s queue.`, 'Cancel token', () => change(v.id, 'cancelled'))} />}
          </View></TokenCard>;
      })}
    </Screen>
  );
}
