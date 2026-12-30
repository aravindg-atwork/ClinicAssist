import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { byId, dayOf, fmtDay, fmtTime, inr, num, paidOf, paySale, payState, saleDue, saleTotal } from '../../lib/logic';
import { saleReceipt, sharePdf } from '../../lib/pdf';
import { toast, useStore } from '../../lib/store';
import type { PayMode } from '../../lib/types';
import { Btn, Card, Chips, ErrorNote, Field, Line, Missing, NoAccess, Screen, Section, Tag, Txt } from '../../lib/ui';
export default function SaleReceipt() {
  const { id } = useLocalSearchParams<{ id: string }>(); const { db, me, can, act } = useStore(); const x = byId(db.sales, id); const [amt, setAmt] = useState<string>(); const [mode, setMode] = useState<PayMode>('Cash'); const [err, setErr] = useState('');
  if (!can('sales.view') && !can('sales.create')) return <NoAccess title="Receipt" />; if (!x) return <Missing title="Receipt" />;
  const due = saleDue(x), st = payState(saleTotal(x), paidOf(x)), a = amt === undefined ? due : num(amt);
  return <Screen title={`Receipt ${x.no}`} footer={<Btn icon="file-pdf-box" label="Share receipt" onPress={() => sharePdf(saleReceipt(db, x))} />}><Card><Txt v="head">{x.customer}</Txt><Txt v="sub">{fmtDay(x.day)}, {fmtTime(x.at)}{x.phone ? ` · ${x.phone}` : ''}</Txt><Tag label={st} t={st === 'Paid' ? 'good' : 'warm'} /></Card>
    <Card>{x.items.map(i => <Line key={i.productId} label={`${i.name}, ${i.qty} ${i.unit}`} value={inr(i.qty * i.price)} />)}{x.discount > 0 && <Line label="Discount" value={inr(-x.discount)} />}<Line bold label="Total" value={inr(saleTotal(x))} />{x.payments.map(p => <Line key={p.id} label={`${p.mode}, ${fmtDay(dayOf(p.at))}`} value={inr(p.amount)} />)}{due > 0 && <Line bold label="Balance" value={inr(due)} />}{!!x.notes && <Txt v="sub">{x.notes}</Txt>}</Card>
    {due > 0 && can('pay.collect') && <Section title="Take payment"><Field label="Amount received" prefix="₹" value={amt ?? String(due)} onChangeText={v => { setAmt(v.replace(/[^\d.]/g, '')); setErr(''); }} keyboardType="decimal-pad" /><Chips wrap label="Paid by" options={['Cash', 'UPI', 'Card', 'Other'] as PayMode[]} value={mode} onChange={setMode} /><ErrorNote text={err} /><Btn kind="soft" label={`Receive ${inr(a)}`} onPress={() => { const o = act(d => paySale(d, id, a, mode, me!), true); if (o.error) return setErr(o.error); setAmt(undefined); toast(`${inr(a)} received`); }} /></Section>}</Screen>;
}
