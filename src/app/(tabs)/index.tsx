import { useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { startVisit } from '../../lib/flow';
import { byId, dayOf, doctors, fmtDay, inr, lowStock, owes, report, saleDue, todays, visitDue, waitText } from '../../lib/logic';
import { MenuButton } from '../../lib/SideMenu';
import { useStore } from '../../lib/store';
import { DayBar, Ticket } from '../../lib/Token';
import { Btn, Card, Empty, Figures, IconBtn, Row, Screen, Section, Shortcuts, Stat, Token, Txt } from '../../lib/ui';

const hello = (h = new Date().getHours()) => h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
export default function Today() {
  const { db, me, can, act } = useStore(); const r = useRouter(); const day = dayOf();
  const list = todays(db), mine = me?.isDoctor && doctors(db).length > 1 ? list.filter(v => v.doctorId === me.id) : list;
  const now = mine.find(v => v.status === 'consult'), waiting = mine.filter(v => v.status === 'waiting'), next = waiting[0], cur = now ?? next, behind = waiting.length - (now ? 0 : 1);
  const name = (id: string) => byId(db.patients, id)?.name ?? 'Deleted patient';
  const dues = [...db.visits.filter(v => owes(db, v)).map(v => ({ id: v.id, day: v.day, name: name(v.patientId), due: visitDue(v), to: `/bill/${v.id}` as const })), ...(can('sales.view') ? db.sales.filter(x => saleDue(x) > 0).map(x => ({ id: x.id, day: x.day, name: x.customer, due: saleDue(x), to: `/sale-receipt/${x.id}` as const })) : [])].sort((a, b) => b.day.localeCompare(a.day));
  const open = db.visits.filter(v => v.followUp && !v.followDone && v.status !== 'cancelled'), today = open.filter(v => v.followUp === day), late = open.filter(v => v.followUp! < day), low = db.products.filter(lowStock);
  const quick = ([['Add patient', 'account-plus-outline', '/add-patient', 'patients.add'], ['Collect', 'cash-plus', '/dues', 'pay.collect'], ['Receipts', 'receipt-text-outline', '/invoices', 'pay.view'], ['Products', 'package-variant-closed', '/products', 'stock.view'], ['Reports', 'chart-bar', '/reports', 'reports.view'], ['Day by day', 'calendar-text-outline', '/day-report', 'reports.view']] as const).filter(q => can(q[3]));
  const none = (text: string) => <Card><Txt v="sub">{text}</Txt></Card>;
  return (
    <Screen tabs back={false} left={<MenuButton />} title={db.settings.clinicName} right={<IconBtn icon="bell-outline" label="Alerts" badge={db.notices.some(n => !n.read)} onPress={() => r.push('/notices')} />}>
      <View style={{ marginTop: -6 }}><Txt v="title">{hello()}, {me?.name}</Txt><Txt v="sub">{fmtDay(day)}</Txt></View>
      {can('queue.view') && <Ticket n={cur?.token} label={now ? 'With the doctor' : next ? 'Next in line' : 'Queue'} title={cur ? name(cur.patientId) : 'Nobody is waiting'} sub={cur ? [cur.complaint, behind ? `${behind} waiting behind` : 'Nobody waiting behind'].filter(Boolean).join(' · ') : 'The next token will show here'}>
        {now ? can('consult.write') && <Btn kind="light" label="Continue consultation" icon="stethoscope" onPress={() => r.push(`/consult/${now.id}`)} /> : next ? can('queue.change') && <Btn kind="light" label="Call this patient" icon="bullhorn-outline" onPress={() => startVisit(act, r, next.id, can('consult.write'))} /> : can('patients.add') && <Btn kind="light" label="Add a patient" icon="account-plus-outline" onPress={() => r.push('/add-patient')} />}
      </Ticket>}
      {can('queue.view') && <Card><DayBar parts={[{ label: 'Done', n: mine.filter(v => v.status === 'done').length, t: 'faint' }, { label: 'With doctor', n: mine.filter(v => v.status === 'consult').length, t: 'brand' }, { label: 'Waiting', n: waiting.length, t: 'goldBar' }]} /></Card>}
      {(can('pay.today') || can('pay.view')) && <Figures>{can('pay.today') && <Stat label="Collected today" value={inr(report(db, [day, day]).total)} />}{can('pay.view') && <Stat label="Still to collect" value={inr(dues.reduce((a, x) => a + x.due, 0))} t={dues.length ? 'warm' : 'plain'} />}</Figures>}
      {!!quick.length && <Shortcuts items={quick.map(([label, icon, to]) => ({ label, icon, onPress: () => r.push(to) }))} />}
      {can('queue.view') && waiting.length > 0 && <Section title="Waiting" right={<Btn small kind="soft" label="Open queue" onPress={() => r.push('/queue')} />}><Card pad={false}>{waiting.slice(0, 4).map((v, i, a) => <Row key={v.id} last={i === a.length - 1} left={<Token n={v.token} />} title={name(v.patientId)} sub={waitText(i + (now ? 1 : 0), db.settings.waitMins)} onPress={can('patients.view') ? () => r.push(`/patient/${v.patientId}`) : undefined} />)}</Card></Section>}
      {can('follow.view') && <Section title="Expected today" right={open.length > 0 ? <Btn small kind="soft" label="All follow-ups" onPress={() => r.push('/follow-ups')} /> : undefined}>{today.length ? <Card pad={false}>{today.slice(0, 4).map((v, i, a) => <Row key={v.id} last={i === a.length - 1} icon="calendar-clock" title={name(v.patientId)} sub={v.diagnosis || `Seen ${fmtDay(v.day)}`} onPress={() => r.push('/follow-ups')} />)}</Card> : none('No follow-up visits are planned for today.')}{late.length > 0 && <Card pad={false}><Row last icon="calendar-alert" t="gold" title={`${late.length} missed follow-up${late.length > 1 ? 's' : ''}`} sub="Remind them or change the date" onPress={() => r.push('/follow-ups')} /></Card>}</Section>}
      {can('pay.view') && <Section title="Payments due">{dues.length ? <Card pad={false}>{dues.slice(0, 4).map((x, i, a) => <Row key={x.id} last={i === a.length - 1 && dues.length <= 4} icon="cash-clock" t="warm" title={x.name} sub={fmtDay(x.day)} right={<Txt bold>{inr(x.due)}</Txt>} onPress={() => r.push(x.to)} />)}{dues.length > 4 && <Row last title={`See all ${dues.length}`} onPress={() => r.push('/dues')} />}</Card> : none('Everyone has paid.')}</Section>}
      {can('stock.view') && low.length > 0 && <Card pad={false}><Row last icon="package-variant" t="warm" title={`${low.length} product${low.length > 1 ? 's' : ''} running low`} sub={low.slice(0, 3).map(p => p.name).join(', ')} onPress={() => r.push('/products')} /></Card>}
      {!can('queue.view') && !quick.length && <Empty icon="account-lock-outline" title="Your role doesn’t open anything yet" body="Ask a clinic admin to switch on what you need. You can change your PIN or sign out under More." />}
    </Screen>
  );
}
