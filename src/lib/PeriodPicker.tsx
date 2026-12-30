import React from 'react';
import { Chips, DateField, Txt } from './ui';
import { dayOf, fmtDay, rangeOf, type Period } from './logic';
export type Pick = { p: Period; custom: [string, string] };
export const startPick = (p: Period): Pick => ({ p, custom: [dayOf(), dayOf()] });
export const pickRange = (x: Pick) => rangeOf(x.p, dayOf(), x.custom);
export const rangeText = (x: Pick) => { if (x.p === 'all') return 'All dates'; const [a, b] = pickRange(x); return a === b ? fmtDay(a) : `${fmtDay(a)} to ${fmtDay(b)}`; };
export function PeriodPicker({ value, onChange, all }: { value: Pick; onChange: (v: Pick) => void; all?: boolean }) {
  const o: { v: Period; label: string }[] = [...(all ? [{ v: 'all' as const, label: 'All dates' }] : []), { v: 'today', label: 'Today' }, { v: 'yesterday', label: 'Yesterday' }, { v: 'week', label: 'This week' }, { v: 'month', label: 'This month' }, { v: 'year', label: 'This year' }, { v: 'custom', label: 'Choose dates' }];
  const [a, b] = value.custom;
  return <><Chips options={o} value={value.p} onChange={p => onChange({ ...value, p })} />{value.p === 'custom' ? <><DateField label="From" value={a} max={b} onChange={d => d && onChange({ ...value, custom: [d, b] })} /><DateField label="To" value={b} min={a} onChange={d => d && onChange({ ...value, custom: [a, d] })} /></> : <Txt v="sub">{rangeText(value)}</Txt>}</>;
}
