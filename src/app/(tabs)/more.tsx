import { useRouter, type Href } from 'expo-router';
import React from 'react';
import { roleOf } from '../../lib/logic';
import { useStore } from '../../lib/store';
import { Btn, Card, Row, Screen, Section, Token } from '../../lib/ui';
type Item = [string, string, string, Href, string?];
const GROUPS: [string, Item[]][] = [
  ['Money', [['Payments due', 'Collect what patients owe', 'cash-clock', '/dues', 'pay.view'], ['Receipts', 'Find and share past bills', 'receipt-text-outline', '/invoices', 'pay.view'], ['Reports', 'Collection, patients and dues', 'chart-bar', '/reports', 'reports.view'], ['Day by day', 'Who came and what they paid', 'calendar-text-outline', '/day-report', 'reports.view']]],
  ['Products', [['Products and stock', 'Prices, stock and expiry', 'package-variant-closed', '/products', 'stock.view'], ['Sell products', 'Walk-in or patient', 'basket-outline', '/sell', 'sales.create']]],
  ['Care', [['Follow-ups', 'Who should come back, and when', 'calendar-clock', '/follow-ups', 'follow.view'], ['Treatments', 'Your list and prices', 'spa-outline', '/treatments', 'fees.edit']]],
  ['Clinic', [['Clinic details', 'Name, logo, hours and ID numbers', 'hospital-building', '/settings/clinic', 'clinic.edit'], ['Fees', 'Consultation and returning patients', 'currency-inr', '/settings/fees', 'fees.edit'], ['Staff', 'People, shifts and PINs', 'badge-account-outline', '/staff', 'staff.view'], ['Roles', 'What each role can do', 'shield-account-outline', '/roles', 'roles.edit'], ['Queue and alerts', 'Wait time and what to be told about', 'bell-cog-outline', '/settings/queue', 'clinic.edit'], ['WhatsApp messages', 'Wording for tokens and reminders', 'whatsapp', '/settings/messages', 'clinic.edit'], ['Case sheet and PDFs', 'Sections, colour and footer', 'file-document-edit-outline', '/settings/documents', 'clinic.edit']]],
  ['This app', [['Light or dark', '', 'theme-light-dark', '/settings/look'], ['Help', 'How things work', 'help-circle-outline', '/help']]],
];
export default function More() {
  const { db, me, can, signOut } = useStore(); const r = useRouter();
  return (
    <Screen tabs back={false} title="More">
      <Card pad={false}><Row last left={<Token n={me?.name.replace(/^dr\.?\s*/i, '')[0]?.toUpperCase() ?? ''} size={48} />} title={me?.name ?? ''} sub={`${roleOf(db, me)?.name ?? ''} · Your details and PIN`} onPress={() => r.push('/profile')} /></Card>
      {GROUPS.map(([g, items]) => { const show = items.filter(i => !i[4] || can(i[4])); return show.length ? <Section key={g} title={g}><Card pad={false}>{show.map((x, k) => <Row key={x[0]} last={k === show.length - 1} title={x[0]} sub={x[1]} icon={x[2]} onPress={() => r.push(x[3])} />)}</Card></Section> : null; })}
      <Btn kind="bad" icon="logout" label="Sign out" onPress={signOut} />
    </Screen>
  );
}
