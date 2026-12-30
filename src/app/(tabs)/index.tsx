import { useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { byId, dayOf, doctors, fmtDay, inr, lowStock, owes, report, todays, visitDue, waitText } from '../../lib/logic';
import { useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';
import { Btn, Card, Empty, IconBtn, Row, s, Screen, Section, Stat, Token, Txt } from '../../lib/ui';
import { startVisit } from '../../lib/flow';

export default function Today() {
  const { db, me, can, act } = useStore(); const c = useTheme(), r = useRouter(); const day = dayOf();
  const list = todays(db), mine = me?.isDoctor && doctors(db).length > 1 ? list.filter(v => v.doctorId === me.id) : list;
  const now = mine.find(v => v.status === 'consult'), waiting = mine.filter(v => v.status === 'waiting'), next = waiting[0];
  const name = (id: string) => byId(db.patients, id)?.name ?? 'Deleted patient';
  const dues = db.visits.filter(v => owes(db, v)), follow = db.visits.filter(v => v.followUp && v.followUp <= day && !v.followDone), low = db.products.filter(lowStock);
  const quick = ([['Add patient', 'account-plus-outline', '/add-patient', 'patients.add'], ['Collect', 'cash-plus', '/dues', 'pay.collect'], ['Sell', 'basket-outline', '/sell', 'sales.create'], ['Receipts', 'receipt-text-outline', '/invoices', 'pay.view']] as const).filter(q => can(q[3]));
  return (
    <Screen tabs back={false} title={db.settings.clinicName} right={<IconBtn icon="bell-outline" label="Alerts" badge={db.notices.some(n => !n.read)} onPress={() => r.push('/notices')} />}>
      <Txt v="sub" style={{ marginTop: -12, marginLeft: 4 }}>{fmtDay(day)}</Txt>
      {can('queue.view') && <View style={{ backgroundColor: c.hero, borderRadius: 24, padding: 20, gap: 16 }}>
        <Txt v="sub" bold color={c.heroSub}>{now ? 'With the doctor now' : next ? 'Next in line' : 'Queue'}</Txt>
        {now || next ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Txt color={c.onHero} style={{ fontSize: 54, fontWeight: '800', letterSpacing: -2 }}>{(now ?? next).token}</Txt>
          <View style={{ flex: 1 }}><Txt v="head" color={c.onHero}>{name((now ?? next).patientId)}</Txt><Txt v="sub" color={c.heroSub}>{waiting.length - (now ? 0 : 1)} waiting behind</Txt></View>
        </View> : <Txt v="head" color={c.onHero}>Nobody is waiting</Txt>}
        {now ? can('consult.write') && <Btn label="Continue consultation" icon="stethoscope" onPress={() => r.push(`/consult/${now.id}`)} />
          : next ? can('queue.change') && <Btn label="Call this patient" icon="bullhorn-outline" onPress={() => startVisit(act, r, next.id, can('consult.write'))} />
          : can('patients.add') && <Btn label="Add a patient" icon="account-plus-outline" onPress={() => r.push('/add-patient')} />}
      </View>}
      {can('queue.view') && <View style={s.wrap}><Stat label="Seen today" value={mine.filter(v => v.status === 'done').length} t="good" /><Stat label="Waiting" value={waiting.length} t="gold" />{can('pay.today') && <Stat label="Collected today" value={inr(report(db, [day, day]).total)} t="brand" />}{can('pay.view') && <Stat label="Still to collect" value={inr(dues.reduce((a, v) => a + visitDue(v), 0))} t="warm" />}</View>}
      {!!quick.length && <View style={{ flexDirection: 'row', gap: 8 }}>{quick.map(([l, i, to]) => <View key={l} style={{ flex: 1 }}><Card pad={false}><View style={{ alignItems: 'center', paddingVertical: 4 }}><IconBtn icon={i} label={l} color={c.brandText} onPress={() => r.push(to)} /><Txt v="small" lines={1} style={{ marginTop: -4, marginBottom: 6 }}>{l}</Txt></View></Card></View>)}</View>}
      {can('queue.view') && waiting.length > 0 && <Section title="Waiting" right={<Btn small kind="soft" label="Open queue" onPress={() => r.push('/queue')} />}><Card pad={false}>{waiting.slice(0, 4).map((v, i, a) => <Row key={v.id} last={i === a.length - 1} left={<Token n={v.token} />} title={name(v.patientId)} sub={waitText(i + (now ? 1 : 0), db.settings.waitMins)} onPress={can('patients.view') ? () => r.push(`/patient/${v.patientId}`) : undefined} />)}</Card></Section>}
      {can('follow.view') && follow.length > 0 && <Card pad={false}><Row last icon="calendar-clock" t="gold" title={`${follow.length} follow-up${follow.length > 1 ? 's' : ''} due`} sub="Remind them or change the date" onPress={() => r.push('/follow-ups')} /></Card>}
      {can('stock.view') && low.length > 0 && <Card pad={false}><Row last icon="package-variant" t="warm" title={`${low.length} product${low.length > 1 ? 's' : ''} running low`} sub={low.slice(0, 3).map(p => p.name).join(', ')} onPress={() => r.push('/products')} /></Card>}
      {!can('queue.view') && !quick.length && <Empty icon="account-lock-outline" title="Your role doesn’t open anything yet" body="Ask a clinic admin to switch on what you need. You can change your PIN or sign out under More." />}
    </Screen>
  );
}
