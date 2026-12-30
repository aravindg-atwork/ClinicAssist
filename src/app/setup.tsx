import React, { useState } from 'react';
import { cleanPhone, PRESETS, uid, validPhone } from '../lib/logic';
import { hashPin, newSalt, useStore } from '../lib/store';
import { Btn, Card, Chips, Field, Icon, Screen, Toggle, Txt } from '../lib/ui';
import { useTheme } from '../lib/theme';

export default function Setup() {
  const { act, enter } = useStore(); const c = useTheme();
  const [f, setF] = useState({ clinic: '', name: '', phone: '', pin: '', pin2: '' }); const [type, setType] = useState('Naturopathy'); const [doctor, setDoctor] = useState(true);
  const [tried, setTried] = useState(false); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const err = { clinic: f.clinic.trim() ? '' : 'Enter the clinic’s name', name: f.name.trim() ? '' : 'Enter your name', phone: validPhone(f.phone) ? '' : 'Enter a 10-digit phone number', pin: /^\d{4,6}$/.test(f.pin) ? '' : 'Use 4 to 6 numbers', pin2: f.pin === f.pin2 ? '' : 'The PINs don’t match' };
  const go = async () => {
    setTried(true); if (Object.values(err).some(Boolean)) return;
    setBusy(true); const id = uid(), salt = newSalt(), pinHash = await hashPin(f.pin, salt);
    act(db => ({ db: { ...db, ready: true, settings: { ...db.settings, clinicName: f.clinic.trim(), clinicType: type, phone: cleanPhone(f.phone), sheetTemplate: type === 'Naturopathy' ? 'naturopathy' : 'general', idPrefix: f.clinic.trim().split(/\s+/).map(w => w[0]).join('').replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase() || 'CA' },
      staff: [{ id, salt, pinHash, name: f.name.trim(), phone: cleanPhone(f.phone), email: '', designation: doctor ? 'Doctor' : 'Clinic admin', roleId: 'admin', isDoctor: doctor, active: true, discountLimit: 0, shift: 'full', hours: { am: ['09:00', '13:00'], pm: ['17:00', '21:00'] } }] } }));
    enter(id);
  };
  const e = (k: keyof typeof err) => tried ? err[k] : '';
  return (
    <Screen title="Set up your clinic" back={false} footer={<Btn label="Open my clinic" onPress={go} busy={busy} />}>
      <Card style={{ backgroundColor: c.hero, borderColor: c.hero }}><Icon name="stethoscope" size={30} color={c.heroSub} /><Txt v="head" color={c.onHero}>ClinicAssist</Txt><Txt v="sub" color={c.heroSub}>Queue, case sheets, prescriptions and billing for your clinic. Everything stays on this phone.</Txt></Card>
      <Field label="Clinic name" value={f.clinic} onChangeText={set('clinic')} error={e('clinic')} />
      <Chips label="Kind of clinic" wrap options={[...Object.keys(PRESETS), 'Other']} value={type} onChange={setType} />
      <Field label="Your name" value={f.name} onChangeText={set('name')} error={e('name')} autoComplete="name" />
      <Field label="Your phone number" value={f.phone} onChangeText={set('phone')} error={e('phone')} keyboardType="phone-pad" autoComplete="tel" />
      <Toggle label="I see patients" note="Adds you to the list of doctors" value={doctor} onChange={setDoctor} />
      <Field label="Choose a PIN" value={f.pin} onChangeText={set('pin')} error={e('pin')} hint="4 to 6 numbers. You’ll use it to sign in." keyboardType="number-pad" secureTextEntry maxLength={6} />
      <Field label="Type the PIN again" value={f.pin2} onChangeText={set('pin2')} error={e('pin2')} keyboardType="number-pad" secureTextEntry maxLength={6} />
    </Screen>
  );
}
