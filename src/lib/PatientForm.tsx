import React, { useState } from 'react';
import { View } from 'react-native';
import { hasContacts, pickContact } from './contacts';
import type { NewPatient } from './logic';
import { SheetForm } from './SheetForm';
import type { Gender } from './types';
import { Btn, Chips, Field, IconBtn, Section } from './ui';
export const blankPatient = (): NewPatient => ({ name: '', phone: '', age: '', gender: 'Male', address: '', blood: '', allergies: '', conditions: '', emName: '', emPhone: '', sheet: {} });
export function PatientForm({ f, set, errors, startOpen, sheet = true }: { f: NewPatient; set: (p: Partial<NewPatient>) => void; errors: { name?: string; phone?: string }; startOpen?: boolean; sheet?: boolean }) {
  const [more, setMore] = useState(!!startOpen); const [cs, setCs] = useState(false); const [nums, setNums] = useState<string[]>([]);
  const contact = async () => { const x = await pickContact(); if (!x?.phones.length) return; set({ phone: x.phones[0], ...(f.name.trim() ? {} : { name: x.name }) }); setNums(x.phones.length > 1 ? x.phones : []); };
  return <View style={{ gap: 16 }}>
    <Field label="Phone number" value={f.phone} onChangeText={phone => set({ phone })} error={errors.phone} keyboardType="phone-pad" right={hasContacts ? <IconBtn icon="contacts-outline" label="Choose from contacts" onPress={contact} /> : undefined} />
    {nums.length > 0 && <Chips wrap label="This contact has more than one number" options={nums} value={f.phone} onChange={phone => { set({ phone }); setNums([]); }} />}
    <Field label="Full name" value={f.name} onChangeText={name => set({ name })} error={errors.name} autoCapitalize="words" />
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}><Field style={{ width: 90 }} label="Age" value={f.age} onChangeText={v => set({ age: v.replace(/\D/g, '').slice(0, 3) })} keyboardType="number-pad" /><View style={{ flex: 1 }}><Chips wrap label="Gender" options={['Male', 'Female', 'Other'] as Gender[]} value={f.gender} onChange={gender => set({ gender })} /></View></View>
    <Btn kind="soft" small icon={more ? 'minus' : 'plus'} label={more ? 'Hide extra details' : 'Address, allergies and more'} onPress={() => setMore(!more)} />
    {more && <>
      <Field label="Allergies" value={f.allergies} onChangeText={allergies => set({ allergies })} hint="Shown in the queue, consultation and prescription" />
      <Field label="Long-term conditions" value={f.conditions} onChangeText={conditions => set({ conditions })} />
      <Chips wrap label="Blood group" options={['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']} value={f.blood} onChange={b => set({ blood: b === f.blood ? '' : b })} />
      <Field label="Address" value={f.address} onChangeText={address => set({ address })} multiline />
      <Field label="Emergency contact" value={f.emName} onChangeText={emName => set({ emName })} /><Field label="Emergency phone" value={f.emPhone} onChangeText={emPhone => set({ emPhone })} keyboardType="phone-pad" /></>}
    {sheet && <><Btn kind="soft" small icon={cs ? 'minus' : 'clipboard-text-outline'} label={cs ? 'Hide case sheet' : 'Fill the case sheet now'} onPress={() => setCs(!cs)} />{cs && <Section title="Case sheet"><SheetForm value={f.sheet} onChange={sheet => set({ sheet })} /></Section>}</>}
  </View>;
}
