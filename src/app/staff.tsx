import { useRouter } from 'expo-router';
import React from 'react';
import { onShift, roleOf } from '../lib/logic';
import { useStore } from '../lib/store';
import { Btn, Card, NoAccess, Row, Screen, Tag, Token } from '../lib/ui';
export default function StaffList() {
  const { db, can } = useStore(); const r = useRouter(); if (!can('staff.view')) return <NoAccess title="Staff" />;
  return <Screen title="Staff" footer={can('staff.edit') ? <Btn icon="account-plus-outline" label="Add someone" onPress={() => r.push('/staff-edit')} /> : undefined}><Card pad={false}>{db.staff.map((s, i) => <Row key={s.id} last={i === db.staff.length - 1} left={<Token n={s.name.replace(/^dr\.?\s*/i, '')[0]?.toUpperCase()} />} title={s.name} sub={[roleOf(db, s)?.name, s.phone].join(' · ')} right={!s.active ? <Tag label="Switched off" /> : s.isDoctor ? <Tag label={onShift(s) ? 'On shift' : 'Off shift'} t={onShift(s) ? 'good' : 'plain'} /> : undefined} onPress={can('staff.edit') ? () => r.push(`/staff-edit?id=${s.id}`) : undefined} />)}</Card></Screen>;
}
