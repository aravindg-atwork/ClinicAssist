import { useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { startVisit } from '../../lib/flow';
import { byId, dayOf, doctors, fmtDay, inr, lowStock, owes, report, roleOf, saleDue, todays, visitDue, waitText } from '../../lib/logic';
import { MenuButton } from '../../lib/SideMenu';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';
import { Btn, Card, Empty, Icon, IconBtn, Row, s, Screen, Section, Stat, Tile, Token, Txt } from '../../lib/ui';

const hello = (h = new Date().getHours()) => h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
export default function Today() {
  const { db, me, can, act } = useStore(); const c = useTheme(), r = useRouter(); const day = dayOf();
  const list = todays(db), mine = me?.isDoctor && doctors(db).length > 1 ? list.filter(v => v.doctorId === me.id) : list;
  const now = mine.find(v => v.status === 'consult'), waiting = mine.filter(v => v.status === 'waiting'), next = waiting[0], cur = now ?? next;
  const name = (id: string) => byId(db.patients, id)?.name ?? 'Deleted patient';
  const dues = [...db.visits.filter(v => owes(db, v)).map(v => ({ id: v.id, day: v.day, name: name(v.patientId), due: visitDue(v), to: `/bill/${v.id}` as const })), ...(can('sales.view') ? db.sales.filter(x => saleDue(x) > 0).map(x => ({ id: x.id, day: x.day, name: x.customer, due: saleDue(x), to: `/sale-receipt/${x.id}` as const })) : [])].sort((a, b) => b.day.localeCompare(a.day));
  const open = db.visits.filter(v => v.followUp && !v.followDone && v.status !== 'cancelled'), today = open.filter(v => v.followUp === day), late = open.filter(v => v.followUp! < day), low = db.products.filter(lowStock);
  const quick = ([['Add patient', 'account-plus-outline', '/add-patient', 'patients.add'], ['Collect', 'cash-plus', '/dues', 'pay.collect'], ['Receipts', 'receipt-text-outline', '/invoices', 'pay.view'], ['Products', 'package-variant-closed', '/products', 'stock.view'], ['Reports', 'chart-bar', '/reports', 'reports.view'], ['Day by day', 'calendar-text-outline', '/day-report', 'reports.view']] as const).filter(q => can(q[3]));
  const none = (text: string) => <Card><Txt v="sub">{text}</Txt></Card>;
  return (
    <Screen tabs back={false} left={<MenuButton />} title={db.settings.clinicName} right={<IconBtn icon="bell-outline" label="Alerts" badge={db.notices.some(n => !n.read)} onPress={() => r.push('/notices')} />}>
      <View style={{ backgroundColor: c.hero, borderRadius: 24, padding: 20, gap: 4, overflow: 'hidden' }}>
        <View style={{ position: 'absolute', right: -18, bottom: -26, opacity: 0.16, pointerEvents: 'none' }}><Icon name="stethoscope" size={150} color={c.onHero} /></View>
        <Txt v="sub" color={c.heroSub}>{hello()}</Txt><Txt v="title" color={c.onHero} lines={1}>{me?.name ?? ''}</Txt><Txt v="sub" color={c.heroSub}>{[roleOf(db, me)?.name, fmtDay(day)].filter(Boolean).join(' · ')}</Txt>
      </View>
      {can('queue.view') && <View style={s.wrap}><Stat label="Patients today" value={mine.length} /><Stat label="Waiting" value={waiting.length} t="gold" /><Stat label="With doctor" value={mine.filter(v => v.status === 'consult').length} t="warm" /><Stat label="Done" value={mine.filter(v => v.status === 'done').length} t="good" />{can('pay.today') && <Stat label="Collected today" value={inr(report(db, [day, day]).total)} t="brand" />}{can('follow.view') && <Stat label="Expected today" value={today.length} />}</View>}
      {!!quick.length && <View style={[s.wrap, { gap: 10 }]}>{quick.map(([l, i, to]) => <Card key={l} pad={false} style={{ flexGrow: 1, flexBasis: '30%' }}><Tile icon={i} label={l} onPress={() => r.push(to)} /></Card>)}</View>}
      {can('queue.view') && <Section title={now || !next ? 'With the doctor' : 'Next in line'}><Card>{cur ? <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Token n={cur.token} t={now ? 'warm' : 'brand'} size={56} /><View style={{ flex: 1 }}><Txt v="head">{name(cur.patientId)}</Txt><Txt v="sub">{waiting.length - (now ? 0 : 1)} waiting behind</Txt></View></View>
        {now ? can('consult.write') && <Btn label="Continue consultation" icon="stethoscope" onPress={() => r.push(`/consult/${now.id}`)} /> : can('queue.change') && <Btn label="Call this patient" icon="bullhorn-outline" onPress={() => startVisit(act, r, cur.id, can('consult.write'))} />}
      </> : <><Txt v="sub">Nobody is with the doctor, and nobody is waiting.</Txt>{can('patients.add') && <Btn kind="soft" label="Add a patient" icon="account-plus-outline" onPress={() => r.push('/add-patient')} />}</>}</Card></Section>}
      {can('queue.view') && waiting.length > 0 && <Section title="Waiting" right={<Btn small kind="soft" label="Open queue" onPress={() => r.push('/queue')} />}><Card pad={false}>{waiting.slice(0, 4).map((v, i, a) => <Row key={v.id} last={i === a.length - 1} left={<Token n={v.token} />} title={name(v.patientId)} sub={waitText(i + (now ? 1 : 0), db.settings.waitMins)} onPress={can('patients.view') ? () => r.push(`/patient/${v.patientId}`) : undefined} />)}</Card></Section>}
      {can('follow.view') && <Section title="Expected today" right={open.length > 0 ? <Btn small kind="soft" label="All follow-ups" onPress={() => r.push('/follow-ups')} /> : undefined}>{today.length ? <Card pad={false}>{today.slice(0, 4).map((v, i, a) => <Row key={v.id} last={i === a.length - 1} icon="calendar-clock" title={name(v.patientId)} sub={v.diagnosis || `Seen ${fmtDay(v.day)}`} onPress={() => r.push('/follow-ups')} />)}</Card> : none('No follow-up visits are planned for today.')}{late.length > 0 && <Card pad={false}><Row last icon="calendar-alert" t="gold" title={`${late.length} missed follow-up${late.length > 1 ? 's' : ''}`} sub="Remind them or change the date" onPress={() => r.push('/follow-ups')} /></Card>}</Section>}
      {can('pay.view') && <Section title="Payments due" right={dues.length ? <Txt bold color={c.warm}>{inr(dues.reduce((a, x) => a + x.due, 0))}</Txt> : undefined}>{dues.length ? <Card pad={false}>{dues.slice(0, 4).map((x, i, a) => <Row key={x.id} last={i === a.length - 1 && dues.length <= 4} icon="cash-clock" t="warm" title={x.name} sub={fmtDay(x.day)} right={<Txt bold>{inr(x.due)}</Txt>} onPress={() => r.push(x.to)} />)}{dues.length > 4 && <Row last title={`See all ${dues.length}`} onPress={() => r.push('/dues')} />}</Card> : none('Everyone has paid.')}</Section>}
      {can('stock.view') && low.length > 0 && <Card pad={false}><Row last icon="package-variant" t="warm" title={`${low.length} product${low.length > 1 ? 's' : ''} running low`} sub={low.slice(0, 3).map(p => p.name).join(', ')} onPress={() => r.push('/products')} /></Card>}
      {!can('queue.view') && !quick.length && <Empty icon="account-lock-outline" title="Your role doesn’t open anything yet" body="Ask a clinic admin to switch on what you need. You can change your PIN or sign out under More." />}
    </Screen>
  );
}
