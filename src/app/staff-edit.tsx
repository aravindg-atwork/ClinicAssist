import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { byId, num, saveStaff, uid, validPhone } from '../lib/logic';
import { hashPin, newSalt, toast, useStore } from '../lib/store';
import type { Shift, Staff } from '../lib/types';
import { Btn, Card, Chips, ErrorNote, Field, NoAccess, Screen, Toggle, Txt } from '../lib/ui';
const T = /^([01]\d|2[0-3]):[0-5]\d$/;
export default function StaffEdit() {
  const { id, doctor } = useLocalSearchParams<{ id?: string; doctor?: string }>(); const { db, me, can, act } = useStore(); const r = useRouter(); const old = byId(db.staff, id);
  const [f, setF] = useState<Staff>(() => old ?? { id: uid(), name: '', phone: '', email: '', designation: doctor ? 'Doctor' : '', roleId: doctor ? 'doctor' : 'reception', isDoctor: !!doctor, active: true, salt: '', pinHash: '', discountLimit: 0, shift: 'full', hours: { am: ['09:00', '13:00'], pm: ['17:00', '21:00'] } });
  const [fee, setFee] = useState(old?.fee === undefined ? '' : String(old.fee)); const [lim, setLim] = useState(String(old?.discountLimit || '')); const [pin, setPin] = useState(''); const [tried, setTried] = useState(false); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  if (!can('staff.edit')) return <NoAccess title="Staff" />; const up = (x: Partial<Staff>) => { setF({ ...f, ...x }); setErr(''); }; const admin = !!byId(db.roles, me?.roleId)?.locked;
  // Only an admin may hand out, edit or reset an admin, otherwise anyone who edits staff could make themselves one.
  const roles = db.roles.filter(x => admin || !x.locked); if (!admin && !!byId(db.roles, old?.roleId)?.locked) return <NoAccess title={old!.name} />;
  const pinBad = pin ? !/^\d{4,6}$/.test(pin) : !old; const hoursBad = f.isDoctor && f.shift !== 'full' && [...f.hours.am, ...f.hours.pm].some(x => !T.test(x));
  const save = async () => { setTried(true); if (!f.name.trim() || !validPhone(f.phone) || pinBad || hoursBad) return; setBusy(true); let s: Staff = { ...f, fee: fee === '' ? undefined : num(fee), discountLimit: num(lim) }; if (pin) { const salt = newSalt(); s = { ...s, salt, pinHash: await hashPin(pin, salt) }; } const o = act(d => saveStaff(d, s), true); setBusy(false); if (o.error) return setErr(o.error); toast('Saved'); r.back(); };
  const time = (k: 'am' | 'pm', i: 0 | 1, label: string) => <Field style={{ flex: 1 }} label={label} value={f.hours[k][i]} onChangeText={v => { const h = [...f.hours[k]] as [string, string]; h[i] = v; up({ hours: { ...f.hours, [k]: h } }); }} keyboardType="numbers-and-punctuation" error={tried && !T.test(f.hours[k][i]) ? 'Like 09:00' : ''} />;
  return <Screen title={old ? old.name : 'Add someone'} footer={<><ErrorNote text={err} /><Btn label="Save" onPress={save} busy={busy} /></>}>
    <Field label="Name" value={f.name} onChangeText={name => up({ name })} error={tried && !f.name.trim() ? 'Enter a name' : ''} /><Field label="Phone number" value={f.phone} onChangeText={phone => up({ phone })} keyboardType="phone-pad" error={tried && !validPhone(f.phone) ? 'Enter a 10-digit phone number' : ''} /><Field label="Job title" value={f.designation} onChangeText={designation => up({ designation })} hint={f.isDoctor ? 'Printed on prescriptions, with qualifications' : undefined} /><Field label="Department" value={f.department ?? ''} onChangeText={department => up({ department })} />
    <Chips wrap label="Role" options={roles.map(x => ({ v: x.id, label: x.name }))} value={f.roleId} onChange={roleId => up({ roleId })} /><Txt v="small" style={{ marginTop: -10 }}>{byId(db.roles, f.roleId)?.note}</Txt>
    <Field label={old ? 'New PIN' : 'PIN'} value={pin} onChangeText={setPin} keyboardType="number-pad" secureTextEntry maxLength={6} error={tried && pinBad ? 'Use 4 to 6 numbers' : ''} hint={old ? 'Leave empty to keep the current one' : '4 to 6 numbers. They sign in with this.'} />
    <Card><Toggle label="Sees patients" note="Can be chosen as the doctor for a visit" value={f.isDoctor} onChange={isDoctor => up({ isDoctor })} />{f.isDoctor && <><Field label="Their consultation fee" prefix="₹" value={fee} onChangeText={x => setFee(x.replace(/[^\d.]/g, ''))} keyboardType="decimal-pad" hint={`Leave empty to use the clinic fee, ₹${db.settings.defaultFee}`} /><Chips wrap label="Shift" options={[{ v: 'full', label: 'All day' }, { v: 'morning', label: 'Morning' }, { v: 'evening', label: 'Evening' }, { v: 'dual', label: 'Morning and evening' }] as { v: Shift; label: string }[]} value={f.shift} onChange={shift => up({ shift })} />
      {(f.shift === 'morning' || f.shift === 'dual') && <View style={{ flexDirection: 'row', gap: 12 }}>{time('am', 0, 'Morning from')}{time('am', 1, 'Until')}</View>}{(f.shift === 'evening' || f.shift === 'dual') && <View style={{ flexDirection: 'row', gap: 12 }}>{time('pm', 0, 'Evening from')}{time('pm', 1, 'Until')}</View>}</>}</Card>
    {!byId(db.roles, f.roleId)?.locked && <Field label="Largest discount they can give" prefix="₹" value={lim} onChangeText={x => setLim(x.replace(/[^\d.]/g, ''))} keyboardType="decimal-pad" />}
    {old && old.id !== me?.id && <Toggle label="Can sign in" note="Switch off when someone leaves. Their past work stays." value={f.active} onChange={active => up({ active })} />}</Screen>;
}
