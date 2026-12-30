import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { num } from '../../lib/logic';
import { toast } from '../../lib/store';
import { useSettings } from '../../lib/useSettings';
import { Btn, Card, Chips, Field, NoAccess, Row, Screen, Toggle, Txt } from '../../lib/ui';
export default function Fees() {
  const { s, set, can } = useSettings(); const r = useRouter(); const [f, setF] = useState({ defaultFee: String(s.defaultFee), returningOn: s.returningOn, returningFee: String(s.returningFee || ''), feeUpfront: s.feeUpfront, treatmentMode: s.treatmentMode, treatmentPlusFee: s.treatmentPlusFee }); if (!can('fees.edit')) return <NoAccess title="Fees" />; const up = (x: Partial<typeof f>) => setF({ ...f, ...x }); const free = f.treatmentMode && !f.treatmentPlusFee;
  return <Screen title="Fees" footer={<Btn label="Save fees" onPress={() => { set({ ...f, defaultFee: num(f.defaultFee), returningFee: num(f.returningFee) }); toast('Fees saved. New tokens use them.'); }} />}>
    <Card><Toggle label="Charge by treatment" note="The bill is made of the treatments given" value={f.treatmentMode} onChange={treatmentMode => up({ treatmentMode })} />{f.treatmentMode && <Toggle label="Also charge a consultation fee" value={f.treatmentPlusFee} onChange={treatmentPlusFee => up({ treatmentPlusFee })} />}</Card>
    {free ? <Txt v="sub">Bills will only include treatments.</Txt> : <><Field label="Consultation fee" prefix="₹" value={f.defaultFee} onChangeText={x => up({ defaultFee: x.replace(/[^\d.]/g, '') })} keyboardType="decimal-pad" hint="A doctor can have their own fee under Staff" /><Chips wrap options={['100', '200', '300', '500', '700', '1000'].map(v => ({ v, label: `₹${v}` }))} value={f.defaultFee} onChange={defaultFee => up({ defaultFee })} />
      <Card><Toggle label="Different fee for returning patients" note="Applies from their second visit, for every doctor" value={f.returningOn} onChange={returningOn => up({ returningOn })} />{f.returningOn && <Field label="Returning patient fee" prefix="₹" value={f.returningFee} onChangeText={x => up({ returningFee: x.replace(/[^\d.]/g, '') })} keyboardType="decimal-pad" />}</Card><Card><Toggle label="Collect at check-in" note={f.feeUpfront ? 'The bill opens as soon as a token is given' : 'Bills are collected after the consultation'} value={f.feeUpfront} onChange={feeUpfront => up({ feeUpfront })} /></Card></>}
    <Card pad={false}><Row last icon="spa-outline" title="Treatments and prices" onPress={() => r.push('/treatments')} /></Card></Screen>;
}
