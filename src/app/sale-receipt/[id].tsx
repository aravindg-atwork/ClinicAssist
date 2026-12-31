import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { byId, inr, num, paySale, saleDue } from '../../lib/logic';
import { saleReceipt, sharePdf } from '../../lib/pdf';
import { Receipt } from '../../lib/ReceiptView';
import { saleBill } from '../../lib/receipt';
import { toast, useStore } from '../../lib/store';
import type { PayMode } from '../../lib/types';
import { Btn, Chips, ErrorNote, Field, Missing, NoAccess, Screen, Section } from '../../lib/ui';
export default function SaleReceipt() {
  const { id } = useLocalSearchParams<{ id: string }>(); const { db, me, can, act } = useStore(); const x = byId(db.sales, id); const [amt, setAmt] = useState<string>(); const [mode, setMode] = useState<PayMode>('Cash'); const [err, setErr] = useState('');
  if (!can('sales.view') && !can('sales.create')) return <NoAccess title="Receipt" />; if (!x) return <Missing title="Receipt" />;
  const due = saleDue(x), a = amt === undefined ? due : num(amt);
  return <Screen title={`Receipt ${x.no}`}><Receipt b={saleBill(db, x)} onPdf={() => sharePdf(saleReceipt(db, x))} />
    {due > 0 && can('pay.collect') && <Section title="Take payment"><Field label="Amount received" prefix="₹" value={amt ?? String(due)} onChangeText={v => { setAmt(v.replace(/[^\d.]/g, '')); setErr(''); }} keyboardType="decimal-pad" /><Chips wrap label="Paid by" options={['Cash', 'UPI', 'Card', 'Other'] as PayMode[]} value={mode} onChange={setMode} /><ErrorNote text={err} /><Btn kind="soft" label={`Receive ${inr(a)}`} onPress={() => { const o = act(d => paySale(d, id, a, mode, me!), true); if (o.error) return setErr(o.error); setAmt(undefined); toast(`${inr(a)} received`); }} /></Section>}</Screen>;
}
