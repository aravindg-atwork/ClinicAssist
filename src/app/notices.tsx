import { useRouter } from 'expo-router';
import React from 'react';
import { byId, dayOf, fmtDay, fmtTime } from '../lib/logic';
import { useStore } from '../lib/store';
import { Btn, Card, Empty, Row, Screen } from '../lib/ui';
const I = { queue: ['account-plus-outline', 'brand'], ready: ['stethoscope', 'warm'], done: ['bullhorn-outline', 'gold'], payment: ['cash-check', 'good'] } as const;
export default function Notices() {
  const { db, can, act } = useStore(); const r = useRouter(); const list = db.notices.filter(n => n.kind === 'payment' ? can('pay.view') : can('queue.view'));
  return <Screen title="Alerts" right={list.some(n => !n.read) ? <Btn small kind="soft" label="Mark all read" onPress={() => act(d => ({ db: { ...d, notices: d.notices.map(n => ({ ...n, read: true })) } }))} /> : undefined}>{list.length ? <Card pad={false}>{list.map((n, i) => <Row key={n.id} last={i === list.length - 1} icon={I[n.kind][0]} t={n.read ? 'plain' : I[n.kind][1]} title={n.title} sub={`${n.body}\n${n.at && dayOf(n.at) === dayOf() ? 'Today' : fmtDay(dayOf(n.at))}, ${fmtTime(n.at)}`} onPress={() => { act(d => ({ db: { ...d, notices: d.notices.map(x => x.id === n.id ? { ...x, read: true } : x) } })); const v = byId(db.visits, n.visitId); if (n.kind === 'payment' && v) r.push(`/bill/${v.id}`); else if (v?.status === 'consult' && can('consult.write')) r.push(`/consult/${v.id}`); else if (v?.day === dayOf()) r.dismissTo('/queue'); else if (v && can('patients.view')) r.push(`/patient/${v.patientId}`); }} />)}</Card> : <Empty icon="bell-outline" title="No alerts" body="New patients, finished consultations and payments show up here." />}</Screen>;
}
