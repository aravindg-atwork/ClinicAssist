import React from 'react';
import { useSettings } from '../../lib/useSettings';
import { Card, Icon, Row, Screen } from '../../lib/ui';
export default function Look() { const { s, set } = useSettings(); const O = [['system', 'Same as this phone', 'cellphone'], ['light', 'Light', 'white-balance-sunny'], ['dark', 'Dark', 'weather-night']] as const; return <Screen title="Light or dark"><Card pad={false}>{O.map(([k, l, i], n) => <Row key={k} last={n === 2} icon={i} title={l} right={s.theme === k ? <Icon name="check" /> : <></>} onPress={() => set({ theme: k })} />)}</Card></Screen>; }
