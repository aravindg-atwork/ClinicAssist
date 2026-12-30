import React, { useState } from 'react';
import { DEFAULT_WA, fill } from '../../lib/logic';
import { toast } from '../../lib/store';
import { useTheme } from '../../lib/theme';
import { useSettings } from '../../lib/useSettings';
import { Btn, Card, Chips, Field, NoAccess, s as st, Screen, Txt } from '../../lib/ui';
import { View } from 'react-native';
const M = [['token', 'Token', ['patient', 'clinic', 'token', 'wait', 'time', 'phone']], ['followUp', 'Follow-up reminder', ['patient', 'clinic', 'date', 'phone']], ['due', 'Payment reminder', ['patient', 'clinic', 'amount', 'phone']], ['general', 'Starting a chat', ['patient', 'clinic', 'phone']]] as const;
const N: Record<string, string> = { patient: 'Patient name', clinic: 'Clinic name', token: 'Token', wait: 'Wait', time: 'Time', phone: 'Clinic phone', date: 'Date', amount: 'Amount' };
export default function Messages() {
  const { s, set, can } = useSettings(); const c = useTheme(); const [f, setF] = useState(s.wa); if (!can('clinic.edit')) return <NoAccess title="WhatsApp messages" />; const ex = { patient: 'Meena', clinic: s.clinicName, token: '7', wait: 'about 30 min', time: '11:30 AM', phone: s.phone || 'your number', date: 'Mon, 4 Jan 2027', amount: '₹200' };
  return <Screen title="WhatsApp messages" footer={<Btn label="Save messages" onPress={() => { set({ wa: f }); toast('Messages saved'); }} />}><Txt v="sub">WhatsApp opens with the message ready. You press send.</Txt>{M.map(([k, title, vars]) => <Card key={k}><View style={st.between}><Txt v="head">{title}</Txt>{f[k] !== DEFAULT_WA[k] && <Btn small kind="line" label="Use original" onPress={() => setF({ ...f, [k]: DEFAULT_WA[k] })} />}</View><Field label="Message" value={f[k]} onChangeText={v => setF({ ...f, [k]: v })} multiline /><Chips wrap label="Tap to add" options={vars.map(v => ({ v: v as string, label: N[v] }))} value={undefined} onChange={v => setF({ ...f, [k]: `${f[k].trimEnd()} {${v}}` })} /><View style={{ backgroundColor: c.brandSoft, borderRadius: 12, padding: 12 }}><Txt v="small" bold>They’ll see</Txt><Txt v="sub" color={c.text}>{fill(f[k], ex)}</Txt></View></Card>)}</Screen>;
}
