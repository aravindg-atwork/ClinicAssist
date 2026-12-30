import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { byId, collect, dayOf, fill, fmtDay, inr, num, paidOf, payState, visitDue, visitSub, visitTotal } from '../../lib/logic';
import { sharePdf, visitReceipt } from '../../lib/pdf';
import { toast, useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';
import type { PayMode } from '../../lib/types';
import { Btn, Card, Chips, ErrorNote, Field, Line, Missing, NoAccess, Screen, Section, Tag, Txt, whatsapp } from '../../lib/ui';
export default function Bill() {
  const { id } = useLocalSearchParams<{ id: string }>(); const { db, me, can, act } = useStore(); const c = useTheme(); const v = byId(db.visits, id), p = byId(db.patients, v?.patientId);
  const [disc, setDisc] = useState(v?.discount ? String(v.discount) : ''); const [amt, setAmt] = useState<string>(); const [mode, setMode] = useState<PayMode>('Cash'); const [err, setErr] = useState('');
  if (!can('pay.view') && !can('pay.collect')) return <NoAccess title="Bill" />; if (!v) return <Missing title="Bill" />;
  const draft = { ...v, discount: num(disc) }, due = visitDue(draft), amount = amt === undefined ? due : num(amt), settled = visitDue(v) === 0 && !!v.receiptNo;
  const pay = () => { const o = act(d => collect(d, id, amount, mode, num(disc), me!), true); if (o.error) return setErr(o.error); setErr(''); setAmt(undefined); toast(amount > 0 ? `${inr(amount)} received` : 'Bill closed'); };
  const state = payState(visitTotal(v), paidOf(v));
  return (
    <Screen title={v.receiptNo ? `Receipt ${v.receiptNo}` : 'Bill'} footer={!settled && can('pay.collect') ? <><ErrorNote text={err} /><Btn icon="cash-check" label={due > 0 ? `Receive ${inr(amount)}` : 'Close with nothing to pay'} onPress={pay} /></> : v.receiptNo ? <Btn icon="file-pdf-box" label="Share receipt" onPress={() => sharePdf(visitReceipt(db, v))} /> : undefined}>
      <Card><Txt v="head">{p?.name ?? 'Deleted patient'}</Txt><Txt v="sub">{p?.code} · {fmtDay(v.day)} · {byId(db.staff, v.doctorId)?.name}</Txt><Tag label={state} t={state === 'Paid' ? 'good' : 'warm'} /></Card>
      <Card>{v.fee > 0 && <Line label="Consultation" value={inr(v.fee)} />}{v.treatments.map(t => <Line key={t.id} label={t.name} value={inr(t.price)} />)}{visitSub(v) === 0 && <Txt v="sub">Nothing was charged for this visit.</Txt>}{draft.discount > 0 && <Line label="Discount" value={inr(-draft.discount)} />}<Line bold label="Total" value={inr(visitTotal(draft))} />{v.payments.map(x => <Line key={x.id} label={`${x.mode}, ${fmtDay(dayOf(x.at))}`} value={inr(x.amount)} color={c.good} />)}{(paidOf(v) > 0 || settled) && <Line bold label="Balance" value={inr(due)} color={due ? c.warm : c.good} />}</Card>
      {!settled && can('pay.collect') && due + num(disc) > 0 && <Section title="Take payment">{can('pay.discount') && <Field label="Discount" prefix="₹" value={disc} onChangeText={x => { setDisc(x.replace(/[^\d.]/g, '')); setErr(''); setAmt(undefined); }} keyboardType="decimal-pad" />}<Field label="Amount received" prefix="₹" value={amt ?? String(due)} onChangeText={x => { setAmt(x.replace(/[^\d.]/g, '')); setErr(''); }} keyboardType="decimal-pad" hint={amount < due ? `${inr(due - amount)} will stay due` : undefined} /><Chips wrap label="Paid by" options={['Cash', 'UPI', 'Card', 'Other'] as PayMode[]} value={mode} onChange={setMode} /></Section>}
      {p && visitDue(v) > 0 && <Btn kind="soft" icon="whatsapp" label="Send a payment reminder" onPress={() => whatsapp(p.phone, fill(db.settings.wa.due, { patient: p.name, clinic: db.settings.clinicName, amount: inr(visitDue(v)), phone: db.settings.phone }))} />}
      {!settled && v.receiptNo && <Btn kind="line" icon="file-pdf-box" label="Share receipt so far" onPress={() => sharePdf(visitReceipt(db, v))} />}
    </Screen>
  );
}
