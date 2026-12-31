import { useRouter } from 'expo-router';
import React from 'react';
import { byId, fmtDay, inr, owes, saleDue, visitDue } from '../lib/logic';
import { useStore } from '../lib/store';
import { Card, Empty, NoAccess, Row, Screen, Section, Stat, Txt, Figures } from '../lib/ui';
export default function Dues() {
  const { db, can } = useStore(); const r = useRouter(); if (!can('pay.view') && !can('pay.collect')) return <NoAccess title="Payments due" />;
  const v = db.visits.filter(x => owes(db, x)).sort((a, b) => a.day.localeCompare(b.day)), x = can('sales.view') ? db.sales.filter(y => saleDue(y) > 0) : []; const sum = v.reduce((a, y) => a + visitDue(y), 0) + x.reduce((a, y) => a + saleDue(y), 0);
  return <Screen title="Payments due">{!v.length && !x.length ? <Empty icon="check-circle-outline" title="Everyone has paid" /> : <><Figures><Stat label="Still to collect" value={inr(sum)} t="warm" /></Figures>
    {v.length > 0 && <Section title="Visits"><Card pad={false}>{v.map((y, i) => <Row key={y.id} last={i === v.length - 1} icon="stethoscope" title={byId(db.patients, y.patientId)?.name ?? 'Deleted patient'} sub={fmtDay(y.day)} right={<Txt bold>{inr(visitDue(y))}</Txt>} onPress={() => r.push(`/bill/${y.id}`)} />)}</Card></Section>}
    {x.length > 0 && <Section title="Products"><Card pad={false}>{x.map((y, i) => <Row key={y.id} last={i === x.length - 1} icon="basket-outline" title={y.customer} sub={`${y.no} · ${fmtDay(y.day)}`} right={<Txt bold>{inr(saleDue(y))}</Txt>} onPress={() => r.push(`/sale-receipt/${y.id}`)} />)}</Card></Section>}</>}</Screen>;
}
