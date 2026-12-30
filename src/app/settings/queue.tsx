import React from 'react';
import { View } from 'react-native';
import { useSettings } from '../../lib/useSettings';
import { Card, Chips, IconBtn, NoAccess, Screen, Section, Toggle, Txt } from '../../lib/ui';
const A = [['queue', 'New patient in the queue', 'For doctors and the front desk'], ['ready', 'Patient called in', 'For the doctor'], ['done', 'Consultation finished', 'So the front desk can send the next person'], ['payment', 'Payment received', 'Only shown to people who can see bills'], ['vibrate', 'Vibrate', 'When an alert arrives']] as const;
export default function QueueSettings() {
  const { s, set, can } = useSettings(); if (!can('clinic.edit')) return <NoAccess title="Queue and alerts" />; const m = s.waitMins; const go = (n: number) => set({ waitMins: Math.min(120, Math.max(1, n)) });
  return <Screen title="Queue and alerts"><Section title="Time per patient"><Card><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20 }}><IconBtn icon="minus" label="One minute less" onPress={() => go(m - 1)} /><Txt v="title">{m} min</Txt><IconBtn icon="plus" label="One minute more" onPress={() => go(m + 1)} /></View><Chips wrap options={['5', '10', '15', '20', '30'].map(v => ({ v, label: `${v} min` }))} value={String(m)} onChange={v => go(Number(v))} /><Txt v="sub">Used to estimate waits. With 6 people ahead, a patient is told about {6 * m} minutes.</Txt></Card></Section>
    <Section title="Alerts in the app"><Card>{A.map(([k, l, n]) => <Toggle key={k} label={l} note={n} value={s.alerts[k]} onChange={v => set({ alerts: { ...s.alerts, [k]: v } })} />)}</Card></Section></Screen>;
}
