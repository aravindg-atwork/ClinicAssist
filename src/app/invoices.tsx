import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { byId, fmtDay, inr, paidOf, payState, saleTotal, visitTotal, within } from '../lib/logic';
import { PeriodPicker, pickRange, startPick } from '../lib/PeriodPicker';
import { useStore } from '../lib/store';
import { Card, Chips, Empty, NoAccess, Row, Screen, Search, Section, Tag, Txt } from '../lib/ui';
export default function Invoices() {
  const { db, can } = useStore(); const r = useRouter(); const [q, setQ] = useState(''); const [st, setSt] = useState('All'); const [pk, setPk] = useState(startPick('all'));
  if (!can('pay.view')) return <NoAccess title="Receipts" />; const range = pickRange(pk), k = q.trim().toLowerCase();
  const rows = [...db.visits.filter(v => v.receiptNo).map(v => { const p = byId(db.patients, v.patientId); return { id: v.id, no: v.receiptNo!, day: v.day, at: v.createdAt, name: p?.name ?? 'Deleted patient', find: `${p?.phone} ${p?.code}`, total: visitTotal(v), paid: paidOf(v), icon: 'stethoscope', to: `/bill/${v.id}` as const }; }), ...(can('sales.view') ? db.sales.map(s => ({ id: s.id, no: s.no, day: s.day, at: s.at, name: s.customer, find: s.phone, total: saleTotal(s), paid: paidOf(s), icon: 'basket-outline', to: `/sale-receipt/${s.id}` as const })) : [])]
    .filter(x => within(x.day, range) && (st === 'All' || payState(x.total, x.paid) === st) && (!k || `${x.no} ${x.name} ${x.find}`.toLowerCase().includes(k))).sort((a, b) => b.at.localeCompare(a.at));
  const days = [...new Set(rows.map(x => x.day))];
  return <Screen title="Receipts"><Search value={q} onChange={setQ} placeholder="Receipt number, name or phone" /><Chips options={['All', 'Paid', 'Part paid', 'Unpaid']} value={st} onChange={setSt} /><PeriodPicker all value={pk} onChange={setPk} />
    {!rows.length && <Empty icon="receipt-text-outline" title={db.visits.some(v => v.receiptNo) || db.sales.length ? 'Nothing matches' : 'No receipts yet'} body="A receipt is made when a payment is taken." />}
    {days.map(d => { const l = rows.filter(x => x.day === d); return <Section key={d} title={fmtDay(d)} right={<Txt v="sub" bold>{inr(l.reduce((a, x) => a + x.total, 0))}</Txt>}><Card pad={false}>{l.map((x, i) => { const s = payState(x.total, x.paid); return <Row key={x.id} last={i === l.length - 1} icon={x.icon} title={x.name} sub={`${x.no} · ${inr(x.total)}`} right={<Tag label={s} t={s === 'Paid' ? 'good' : 'warm'} />} onPress={() => r.push(x.to)} />; })}</Card></Section>; })}</Screen>;
}
