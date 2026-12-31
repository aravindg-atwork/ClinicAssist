import React, { useState } from 'react';
import { View } from 'react-native';
import { allowPhoneAlerts, announce, hasPhoneAlerts } from '../../lib/alerts';
import { toast } from '../../lib/store';
import { useSettings } from '../../lib/useSettings';
import { Btn, Card, Chips, IconBtn, NoAccess, Screen, Section, Toggle, Txt } from '../../lib/ui';
const A = [['queue', 'New patient in the queue', 'For doctors and the front desk'], ['ready', 'Patient called in', 'For the doctor'], ['done', 'Consultation finished', 'So the front desk can send the next person'], ['payment', 'Payment received', 'Only shown to people who can see bills']] as const;
export default function QueueSettings() {
  const { s, set, can } = useSettings(); const [busy, setBusy] = useState(false); if (!can('clinic.edit')) return <NoAccess title="Queue and alerts" />; const m = s.waitMins; const go = (n: number) => set({ waitMins: Math.min(120, Math.max(1, n)) });
  const al = (x: Partial<typeof s.alerts>) => set({ alerts: { ...s.alerts, ...x } });
  const phone = async (on: boolean) => { if (on && !(await allowPhoneAlerts())) return toast('Allow notifications for this app in your phone’s settings, then try again', true); al({ phone: on }); };
  const test = async () => { setBusy(true); const ok = await announce(s.alerts, 'Test alert', 'This is how alerts will look and sound.'); setBusy(false); toast(ok ? 'Test alert sent' : 'Notifications are blocked. Allow them in your phone’s settings.', !ok); };
  return <Screen title="Queue and alerts"><Section title="Time per patient"><Card><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 20 }}><IconBtn icon="minus" label="One minute less" onPress={() => go(m - 1)} /><Txt v="title">{m} min</Txt><IconBtn icon="plus" label="One minute more" onPress={() => go(m + 1)} /></View><Chips wrap options={['5', '10', '15', '20', '30'].map(v => ({ v, label: `${v} min` }))} value={String(m)} onChange={v => go(Number(v))} /><Txt v="sub">Used to estimate waits. With 6 people ahead, a patient is told about {6 * m} minutes.</Txt><Toggle label="Send the first patient straight in" note="With nobody ahead, a new token goes to the doctor without “Call in”. Doesn’t apply when the fee is collected first." value={s.autoCall} onChange={autoCall => set({ autoCall })} /></Card></Section>
    <Section title="Tell me about"><Card>{A.map(([k, l, n]) => <Toggle key={k} label={l} note={n} value={s.alerts[k]} onChange={v => set({ alerts: { ...s.alerts, [k]: v } })} />)}</Card></Section>
    <Section title="How alerts arrive"><Card><Toggle label="Sound" value={s.alerts.sound} onChange={sound => al({ sound })} /><Toggle label="Vibrate" value={s.alerts.vibrate} onChange={vibrate => al({ vibrate })} />{hasPhoneAlerts && <Toggle label="Phone notifications" note="Also show alerts at the top of this phone’s screen and in its notification list" value={s.alerts.phone} onChange={phone} />}<Btn kind="soft" icon="bell-ring-outline" label="Send a test alert" busy={busy} onPress={test} /><Txt v="small">Alerts reach this phone only. Other staff phones don’t get them.</Txt></Card></Section></Screen>;
}
