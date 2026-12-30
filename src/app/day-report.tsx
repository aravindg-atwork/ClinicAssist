import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { byId, dayOf, fmtDay, inr, owes, paidOf, report, visitDue, visitTotal } from '../lib/logic';
import { listPdf, payLabel, sharePdf } from '../lib/pdf';
import { PeriodPicker, pickRange, rangeText, startPick } from '../lib/PeriodPicker';
import { useStore } from '../lib/store';
import type { PayMode } from '../lib/types';
import { Btn, Card, Empty, NoAccess, Row, Screen, Section, Tag, Token, Txt } from '../lib/ui';
export default function DayReport() {
  const { db, can } = useStore(); const r = useRouter(); const [pk, setPk] = useState(startPick('week')); if (!can('reports.view')) return <NoAccess title="Day by day" />;
  const range = pickRange(pk), all = report(db, range); const paidDays = [...db.visits, ...db.sales].flatMap(x => x.payments.map(p => dayOf(p.at))).filter(d => d >= range[0] && d <= range[1]);
  const days = [...new Set([...all.visits.map(v => v.day), ...paidDays])].sort().reverse(); const nm = (id: string) => byId(db.patients, id);
  const pdf = () => sharePdf(listPdf(db, 'Day by day', rangeText(pk), ['Day', 'Token', 'Patient', 'Bill', 'Paid', 'Due'], [...all.visits].sort((a, b) => a.day.localeCompare(b.day) || a.token - b.token).map(v => [fmtDay(v.day), v.token, nm(v.patientId)?.name ?? '', inr(visitTotal(v)), inr(paidOf(v)), inr(owes(db, v) ? visitDue(v) : 0)]), [3, 4, 5], [['Collected in this period, products included', inr(all.total)]]));
  return <Screen title="Day by day" right={<Btn small kind="soft" icon="file-pdf-box" label="Share" onPress={pdf} />}><PeriodPicker value={pk} onChange={setPk} />{!days.length && <Empty icon="calendar-blank-outline" title="No visits or payments" body="Try a longer period." />}
    {days.map(d => { const x = report(db, [d, d]), vs = [...x.visits].sort((a, b) => a.token - b.token); return <Section key={d} title={fmtDay(d)} right={<Txt bold>{inr(x.total)}</Txt>}><Txt v="small">{[`${x.patients} patient${x.patients === 1 ? '' : 's'}`, ...(Object.keys(x.modes) as PayMode[]).filter(m => x.modes[m]).map(m => `${m} ${inr(x.modes[m])}`), x.saleMoney > 0 && `products ${inr(x.saleMoney)}`].filter(Boolean).join(' · ')}</Txt>{vs.length > 0 && <Card pad={false}>{vs.map((v, i) => <Row key={v.id} last={i === vs.length - 1} left={<Token n={v.token} size={38} />} title={nm(v.patientId)?.name ?? 'Deleted patient'} sub={[v.diagnosis || v.complaint, byId(db.staff, v.doctorId)?.name].filter(Boolean).join(' · ')} right={v.status !== 'done' ? <Tag label={v.status === 'consult' ? 'With doctor' : 'Waiting'} t="gold" /> : <Tag label={visitTotal(v) ? `${inr(visitTotal(v))} ${payLabel(v).toLowerCase()}` : 'No charge'} t={visitDue(v) ? 'warm' : 'good'} />} onPress={can('pay.view') ? () => r.push(`/bill/${v.id}`) : undefined} />)}</Card>}</Section>; })}</Screen>;
}
