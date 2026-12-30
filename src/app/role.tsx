import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { byId, can as allowed, deleteRole, PERMS, saveRole, uid } from '../lib/logic';
import { useStore } from '../lib/store';
import type { Role } from '../lib/types';
import { Btn, Card, confirm, ErrorNote, Field, NoAccess, Screen, Section, Toggle } from '../lib/ui';
export default function RoleEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>(); const { db, me, can, act } = useStore(); const r = useRouter(); const old = byId(db.roles, id); const [f, setF] = useState<Role>(() => old ?? { id: uid(), name: '', note: '', perms: [] }); const [err, setErr] = useState('');
  if (!can('roles.edit') || old?.locked) return <NoAccess title="Role" />; const flip = (p: string[], on: boolean) => setF({ ...f, perms: on ? [...new Set([...f.perms, ...p])] : f.perms.filter(x => !p.includes(x)) });
  // People can only hand out what they have themselves.
  const mine = (k: string) => allowed(db, me, k);
  return <Screen title={old ? old.name : 'New role'} footer={<><ErrorNote text={err} /><Btn label="Save role" onPress={() => { const o = act(d => saveRole(d, f), true); if (o.error) setErr(o.error); else r.back(); }} /></>}><Field label="Role name" value={f.name} onChangeText={name => { setF({ ...f, name }); setErr(''); }} /><Field label="What they do" value={f.note} onChangeText={note => setF({ ...f, note })} />
    {PERMS.map(g => { const keys = g.items.map(i => i[0]).filter(mine), all = keys.every(k => f.perms.includes(k)); return <Section key={g.group} title={g.group} right={keys.length ? <Btn small kind="line" label={all ? 'Switch all off' : 'Switch all on'} onPress={() => flip(keys, !all)} /> : undefined}><Card>{g.items.map(([k, label]) => <Toggle key={k} label={label} note={mine(k) ? undefined : 'Your own role doesn’t have this'} disabled={!mine(k)} value={f.perms.includes(k)} onChange={on => flip([k], on)} />)}</Card></Section>; })}
    {old && <Btn kind="bad" label="Delete role" onPress={() => confirm(`Delete ${old.name}?`, 'This can’t be undone.', 'Delete', () => { const o = act(d => deleteRole(d, old.id), true); if (o.error) setErr(o.error); else r.back(); })} />}</Screen>;
}
