import { useRouter } from 'expo-router';
import React from 'react';
import { roleOf } from '../../lib/logic';
import { groupsFor } from '../../lib/menuItems';
import { MenuButton } from '../../lib/SideMenu';
import { useStore } from '../../lib/store';
import { Avatar, Btn, Card, Row, Screen, Section } from '../../lib/ui';
export default function More() {
  const { db, me, can, signOut } = useStore(); const r = useRouter();
  return (
    <Screen tabs back={false} left={<MenuButton />} title="More">
      <Card pad={false}><Row last left={<Avatar who={me} size={48} />} title={me?.name ?? ''} sub={`${roleOf(db, me)?.name ?? ''} · Your details and PIN`} onPress={() => r.push('/profile')} /></Card>
      {groupsFor(can).map(([g, , items]) => <Section key={g} title={g}><Card pad={false}>{items.map((x, k) => <Row key={x[0]} last={k === items.length - 1} title={x[0]} sub={x[1]} icon={x[2]} onPress={() => r.push(x[3])} />)}</Card></Section>)}
      <Btn kind="bad" icon="logout" label="Sign out" onPress={signOut} />
    </Screen>
  );
}
