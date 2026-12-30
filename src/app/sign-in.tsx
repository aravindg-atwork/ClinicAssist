import React, { useRef, useState } from 'react';
import { roleOf } from '../lib/logic';
import { useStore } from '../lib/store';
import { Btn, Card, confirm, Field, Row, Screen, Token, Txt } from '../lib/ui';

export default function SignIn() {
  const { db, signIn, erase } = useStore(); const people = db.staff.filter(s => s.active);
  const [who, setWho] = useState(people.length === 1 ? people[0].id : ''); const [pin, setPin] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const wrong = useRef({ n: 0, until: 0 });
  const go = async () => {
    const left = Math.ceil((wrong.current.until - Date.now()) / 1000);
    if (left > 0) return setErr(`Too many tries. Wait ${left} seconds.`);
    setBusy(true); const ok = await signIn(who, pin); setBusy(false);
    if (ok) return;
    wrong.current.n++; if (wrong.current.n % 5 === 0) wrong.current.until = Date.now() + 30_000;
    setPin(''); setErr('That PIN isn’t right');
  };
  const p = people.find(x => x.id === who);
  return (
    <Screen title={db.settings.clinicName} back={false}>
      {!p ? <><Txt v="sub">Who’s signing in?</Txt><Card pad={false}>{people.map((s, i) => <Row key={s.id} last={i === people.length - 1} left={<Token n={s.name.replace(/^dr\.?\s*/i, '')[0]?.toUpperCase()} size={40} />} title={s.name} sub={roleOf(db, s)?.name} onPress={() => { setWho(s.id); setErr(''); }} />)}</Card></>
        : <><Card pad={false}><Row last left={<Token n={p.name.replace(/^dr\.?\s*/i, '')[0]?.toUpperCase()} size={40} />} title={p.name} sub={roleOf(db, p)?.name} right={people.length > 1 ? <Btn small kind="line" label="Change" onPress={() => { setWho(''); setPin(''); }} /> : <></>} /></Card>
          <Field label="PIN" value={pin} onChangeText={v => { setPin(v); setErr(''); }} error={err} keyboardType="number-pad" secureTextEntry autoFocus maxLength={6} onSubmitEditing={go} />
          <Btn label="Sign in" onPress={go} busy={busy} disabled={pin.length < 4} /></>}
      <Txt v="small" style={{ marginTop: 12 }}>Forgot your PIN? An admin can set a new one under More, Staff. If no admin can sign in, the only way back in is to erase this phone’s clinic data.</Txt>
      <Btn small kind="bad" label="Erase clinic data" onPress={() => confirm('Erase all clinic data?', 'Every patient, visit, bill and product on this phone will be deleted. This can’t be undone.', 'Erase everything', erase)} />
    </Screen>
  );
}
