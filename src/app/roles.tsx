import { useRouter } from 'expo-router';
import React from 'react';
import { useStore } from '../lib/store';
import { Btn, Card, NoAccess, Row, Screen, Txt } from '../lib/ui';
export default function Roles() {
  const { db, can } = useStore(); const r = useRouter(); if (!can('roles.edit')) return <NoAccess title="Roles" />;
  return <Screen title="Roles" footer={<Btn icon="plus" label="Make a new role" onPress={() => r.push('/role')} />}><Txt v="sub">A role decides which screens and buttons someone gets.</Txt><Card pad={false}>{db.roles.map((x, i) => { const n = db.staff.filter(s => s.roleId === x.id).length; return <Row key={x.id} last={i === db.roles.length - 1} icon={x.locked ? 'shield-lock-outline' : 'shield-account-outline'} title={x.name} sub={`${x.note ? x.note + '. ' : ''}${n} ${n === 1 ? 'person' : 'people'}`.replace('..', '.')} right={x.locked ? <></> : undefined} onPress={x.locked ? undefined : () => r.push(`/role?id=${x.id}`)} />; })}</Card></Screen>;
}
