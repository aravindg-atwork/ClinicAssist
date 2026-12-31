import type { DB, Notice, Patient, PayMode, Product, Role, Sale, SaleItem, Settings, Staff, Visit } from './types';

let n = 0;
export const uid = () => Date.now().toString(36) + (n++).toString(36) + Math.random().toString(36).slice(2, 7);
const pad = (x: number, w = 2) => String(x).padStart(w, '0');

// ---- dates: a "day" is the clinic's local calendar day, YYYY-MM-DD ----
export const dayOf = (d: Date | string = new Date()) => {
  const x = typeof d === 'string' ? new Date(d) : d;
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};
export const parseDay = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (day: string, k: number) => { const d = parseDay(day); d.setDate(d.getDate() + k); return dayOf(d); };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const fmtDay = (day: string) => { const d = parseDay(day); return `${WEEK[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
export const fmtMonth = (d: Date) => `${MON[d.getMonth()]} ${d.getFullYear()}`;
export const fmtTime = (iso: string | Date) => {
  const d = new Date(iso); const h = d.getHours();
  return `${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
};
export const inr = (v: number) => {
  const [w, f] = Math.abs(v).toFixed(2).split('.');
  const s = w.length > 3 ? w.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',') + ',' + w.slice(-3) : w;
  return `${v < 0 ? '-' : ''}₹${s}${f === '00' ? '' : '.' + f}`;
};
export const num = (s: string) => { const v = Number(String(s).replace(/,/g, '').trim()); return Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : 0; };
export const cleanPhone = (s: string) => { const d = s.replace(/\D/g, ''); return d.length === 12 && d.startsWith('91') ? d.slice(2) : d.length === 11 && d.startsWith('0') ? d.slice(1) : d; };
export const validPhone = (s: string) => cleanPhone(s).length === 10;

export type Period = 'today' | 'yesterday' | 'week' | 'month' | 'year' | 'all' | 'custom';
export const rangeOf = (p: Period, today = dayOf(), custom?: [string, string]): [string, string] => {
  const d = parseDay(today);
  switch (p) {
    case 'today': return [today, today];
    case 'yesterday': return [addDays(today, -1), addDays(today, -1)];
    case 'week': return [addDays(today, -((d.getDay() + 6) % 7)), today];
    case 'month': return [today.slice(0, 8) + '01', today];
    case 'year': return [today.slice(0, 5) + '01-01', today];
    case 'custom': return custom ?? [today, today];
    default: return ['0000-01-01', '9999-12-31'];
  }
};
export const within = (day: string, [a, b]: [string, string]) => day >= a && day <= b;

// ---- permissions ----
export const PERMS: { group: string; items: [string, string][] }[] = [
  { group: 'Patients', items: [['patients.view', 'See patients'], ['patients.add', 'Add patients'], ['patients.edit', 'Change patient details'], ['patients.delete', 'Delete patients'], ['patients.history', 'See past visits'], ['photos.view', 'See bill photos'], ['photos.add', 'Add bill photos']] },
  { group: 'Queue', items: [['queue.view', 'See the queue'], ['queue.change', 'Call, move or cancel tokens']] },
  { group: 'Consultation', items: [['consult.write', 'Consult and write prescriptions'], ['follow.view', 'See follow-ups'], ['follow.change', 'Set or move follow-ups']] },
  { group: 'Money', items: [['pay.view', 'See bills and receipts'], ['pay.collect', 'Collect payments'], ['pay.discount', 'Give discounts'], ['pay.edit', 'Change a bill after payment'], ['pay.today', "See today's collection"], ['reports.view', 'See reports']] },
  { group: 'Products', items: [['stock.view', 'See products and stock'], ['stock.edit', 'Add products and restock'], ['sales.view', 'See product sales'], ['sales.create', 'Sell products']] },
  { group: 'Clinic', items: [['staff.view', 'See staff'], ['staff.edit', 'Add and change staff'], ['roles.edit', 'Change roles'], ['clinic.edit', 'Change clinic details and settings'], ['fees.edit', 'Change fees and treatments']] },
];
export const ALL_PERMS = PERMS.flatMap(g => g.items.map(i => i[0]));
export const roleOf = (db: DB, s?: Staff) => db.roles.find(r => r.id === s?.roleId);
export const can = (db: DB, s: Staff | undefined, p: string) => { const r = roleOf(db, s); return !!s?.active && !!r && (!!r.locked || r.perms.includes(p)); };

// ---- first-run data ----
export const DEFAULT_WA: Settings['wa'] = {
  token: 'Hi {patient}, you are checked in at {clinic}. Your token is {token}. Expected wait: {wait}, at about {time}.',
  followUp: 'Hi {patient}, this is {clinic}. Your next visit is on {date}. To change it, call {phone}.',
  due: 'Hi {patient}, {amount} is still to be paid at {clinic}. You can pay at your next visit or by UPI. Questions? Call {phone}.',
  general: 'Hi {patient}, this is {clinic}. ',
};
export const emptyDB = (): DB => ({
  v: 1, ready: false,
  settings: {
    clinicName: '', clinicType: 'Naturopathy', address: '', phone: '', email: '', regNo: '', openDays: [1, 2, 3, 4, 5, 6], opens: '10:00', closes: '20:00',
    idPrefix: 'CA', receiptPrefix: '', theme: 'system', waitMins: 10, autoCall: true, defaultFee: 300, returningOn: false, returningFee: 0, feeUpfront: false,
    treatmentMode: false, treatmentPlusFee: true, alerts: { queue: true, ready: true, done: true, payment: true, vibrate: true, sound: true, phone: false },
    wa: { ...DEFAULT_WA }, pdf: { color: '#0F766E', showHeader: true, showDoctor: true, footer: 'Thank you for your visit. Please keep this receipt.' },
    sheetTemplate: 'naturopathy', sheetOff: [],
  },
  patients: [], visits: [], treatments: [], products: [], sales: [], staff: [], notices: [],
  roles: [
    { id: 'admin', name: 'Admin', note: 'Runs the clinic. Can do everything.', perms: [...ALL_PERMS], locked: true },
    { id: 'doctor', name: 'Doctor', note: 'Sees patients and writes prescriptions', perms: ['patients.view', 'patients.add', 'patients.edit', 'patients.history', 'queue.view', 'queue.change', 'consult.write', 'follow.view', 'follow.change', 'pay.view'] },
    { id: 'reception', name: 'Receptionist', note: 'Front desk, queue and payments', perms: ['patients.view', 'patients.add', 'patients.edit', 'queue.view', 'queue.change', 'follow.view', 'follow.change', 'pay.view', 'pay.collect', 'pay.discount', 'pay.today', 'photos.view', 'photos.add', 'stock.view', 'sales.view', 'sales.create'] },
  ],
  seq: { patient: 0, receipt: 0, sale: 0 },
});
export const PRESETS: Record<string, [string, number][]> = {
  Naturopathy: [['Mud therapy', 400], ['Hydrotherapy', 500], ['Steam bath', 350], ['Oil massage', 700], ['Acupressure', 400], ['Acupuncture', 300], ['Foot reflexology', 400]],
  Physiotherapy: [['Exercise session', 400], ['Ultrasound therapy', 300], ['TENS', 250], ['Dry needling', 600]],
  Dental: [['Cleaning', 800], ['Filling', 1000], ['Extraction', 700], ['Root canal', 3500]],
  'General practice': [['Dressing', 150], ['Injection', 50], ['Nebulisation', 150], ['ECG', 300]],
  Ayurveda: [['Abhyanga', 700], ['Shirodhara', 800], ['Kati basti', 600], ['Nasya', 400]],
};

// ---- lookups and totals ----
export const byId = <T extends { id: string }>(list: T[], id?: string) => list.find(x => x.id === id);
export const doctors = (db: DB) => db.staff.filter(s => s.isDoctor && s.active);
export const paidOf = (x: { payments: { amount: number }[] }) => r2(x.payments.reduce((s, p) => s + p.amount, 0));
const r2 = (v: number) => Math.round(v * 100) / 100;
export const visitSub = (v: Visit) => r2(v.fee + v.treatments.reduce((s, t) => s + t.price, 0));
export const visitTotal = (v: Visit) => Math.max(0, r2(visitSub(v) - v.discount));
export const visitDue = (v: Visit) => v.status === 'cancelled' ? 0 : Math.max(0, r2(visitTotal(v) - paidOf(v)));
export const saleSub = (s: Pick<Sale, 'items'>) => r2(s.items.reduce((a, i) => a + i.qty * i.price, 0));
export const saleTotal = (s: Pick<Sale, 'items' | 'discount'>) => Math.max(0, r2(saleSub(s) - s.discount));
export const saleDue = (s: Sale) => Math.max(0, r2(saleTotal(s) - paidOf(s)));
export const payState = (total: number, paid: number) => paid >= total ? 'Paid' : paid > 0 ? 'Part paid' : 'Unpaid';
/** Money is owed once the consultation is over, or straight away when the clinic charges at check-in. */
export const owes = (db: DB, v: Visit) => visitDue(v) > 0 && (v.status === 'done' || (db.settings.feeUpfront && v.fee > 0) || v.payments.length > 0);
export const todays = (db: DB, day = dayOf()) => db.visits.filter(v => v.day === day && v.status !== 'cancelled').sort((a, b) => a.token - b.token);
export const aheadOf = (db: DB, doctorId: string, day = dayOf(), token = Infinity) => todays(db, day).filter(v => v.doctorId === doctorId && v.token < token && (v.status === 'waiting' || v.status === 'consult')).length;
export const waitText = (ahead: number, mins: number) => ahead === 0 ? 'No wait' : `about ${ahead * mins} min`;
export const lowStock = (p: Product) => !p.archived && p.stock <= p.low;
export const feeFor = (s: Settings, doctor: Staff | undefined, isNew: boolean) => {
  if (s.treatmentMode && !s.treatmentPlusFee) return 0;
  if (!isNew && s.returningOn) return s.returningFee;
  return doctor?.fee ?? s.defaultFee;
};
export const onShift = (s: Staff, now = new Date()) => {
  const t = `${pad(now.getHours())}:${pad(now.getMinutes())}`; const inside = ([a, b]: [string, string]) => t >= a && t < b;
  return s.shift === 'full' || (s.shift !== 'evening' && inside(s.hours.am)) || (s.shift !== 'morning' && inside(s.hours.pm));
};
export const fill = (tpl: string, vars: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);

// ---- actions: each takes the data and returns the new data; `error` means nothing changed ----
export type Out<T = unknown> = { db: DB; error?: string; value?: T };
const put = <T extends { id: string }>(list: T[], item: T) => list.some(x => x.id === item.id) ? list.map(x => x.id === item.id ? item : x) : [...list, item];
/** Settings saved by an older version get the newer switches at their usual values. */
export const withDefaults = (d: DB): DB => { const b = emptyDB(); return { ...b, ...d, settings: { ...b.settings, ...d.settings, alerts: { ...b.settings.alerts, ...d.settings?.alerts } } }; };
const alert = (db: DB, kind: Notice['kind'], title: string, body: string, visitId?: string): DB =>
  db.settings.alerts[kind] ? { ...db, notices: [{ id: uid(), kind, title, body, visitId, at: new Date().toISOString(), read: false }, ...db.notices].slice(0, 200) } : db;

export type NewPatient = Omit<Patient, 'id' | 'code' | 'createdAt'>;
export const addPatient = (db: DB, p: NewPatient): Out<Patient> => {
  if (!p.name.trim()) return { db, error: 'Enter the patient’s name' };
  if (!validPhone(p.phone)) return { db, error: 'Enter a 10-digit phone number' };
  const seq = db.seq.patient + 1;
  const patient: Patient = { ...p, name: p.name.trim(), phone: cleanPhone(p.phone), id: uid(), code: `${db.settings.idPrefix || 'CA'}-${pad(seq, 4)}`, createdAt: new Date().toISOString() };
  return { db: { ...db, patients: [...db.patients, patient], seq: { ...db.seq, patient: seq } }, value: patient };
};
export const checkIn = (db: DB, patientId: string, doctorId: string, complaint = '', now = new Date()): Out<Visit> => {
  const p = byId(db.patients, patientId), doc = byId(db.staff, doctorId), day = dayOf(now);
  if (!p) return { db, error: 'This patient no longer exists' };
  if (!doc?.active) return { db, error: 'Choose a doctor' };
  const open = todays(db, day).find(v => v.patientId === patientId && (v.status === 'waiting' || v.status === 'consult'));
  if (open) return { db, error: `${p.name} is already in today’s queue with token ${open.token}` };
  const isNew = !db.visits.some(v => v.patientId === patientId && v.status !== 'cancelled');
  const token = db.visits.filter(v => v.day === day).reduce((m, v) => Math.max(m, v.token), 0) + 1;
  const fee = feeFor(db.settings, doc, isNew);
  // With nobody ahead, the patient goes straight to the doctor, unless they still have to pay at the desk.
  const straight = db.settings.autoCall && !(db.settings.feeUpfront && fee > 0) && aheadOf(db, doctorId, day) === 0;
  const visit: Visit = { id: uid(), patientId, doctorId, day, token, status: straight ? 'consult' : 'waiting', startedAt: straight ? now.toISOString() : undefined, isNew, complaint, diagnosis: '', advice: '', rx: [], treatments: [], fee, discount: 0, payments: [], createdAt: now.toISOString() };
  // Coming in settles any follow-up that was due by today.
  const visits = db.visits.map(v => v.patientId === patientId && v.followUp && v.followUp <= day && !v.followDone ? { ...v, followDone: true } : v);
  return { db: alert({ ...db, visits: [...visits, visit] }, straight ? 'ready' : 'queue', straight ? 'Patient ready' : 'New in the queue', `${p.name}, token ${token}, for ${doc.name}`, visit.id), value: visit };
};
export const setStatus = (db: DB, id: string, status: VisitStatusX): Out<Visit> => {
  const v = byId(db.visits, id); if (!v) return { db, error: 'This visit no longer exists' };
  const p = byId(db.patients, v.patientId);
  if (status === 'cancelled' && v.payments.length) return { db, error: 'This visit has a payment, so it can’t be cancelled' };
  if (status === 'consult') {
    const busy = todays(db, v.day).find(x => x.id !== id && x.doctorId === v.doctorId && x.status === 'consult');
    if (busy) return { db, error: `Finish with ${byId(db.patients, busy.patientId)?.name ?? 'the current patient'} first` };
  }
  const at = new Date().toISOString();
  const next: Visit = { ...v, status, startedAt: status === 'consult' ? v.startedAt ?? at : v.startedAt, doneAt: status === 'done' ? at : undefined };
  let out: DB = { ...db, visits: put(db.visits, next) };
  if (status === 'consult') out = alert(out, 'ready', 'Patient ready', `${p?.name}, token ${v.token}`, id);
  if (status === 'done') out = alert(out, 'done', 'Consultation finished', `${p?.name}, token ${v.token}. Call the next patient.`, id);
  return { db: out, value: next };
};
type VisitStatusX = Visit['status'];
export const saveVisit = (db: DB, v: Visit): Out<Visit> => {
  if (visitTotal(v) < paidOf(v)) return { db, error: `${inr(paidOf(v))} is already paid, so the bill can’t go below that` };
  return { db: { ...db, visits: put(db.visits, v) }, value: v };
};
/** A finished visit that has taken money. Changing what was charged then needs its own permission. */
export const billClosed = (v: Visit) => v.status === 'done' && v.payments.length > 0;
export const editBill = (db: DB, id: string, x: Partial<Pick<Visit, 'fee' | 'treatments'>>, by: Staff): Out<Visit> => {
  const v = byId(db.visits, id); if (!v) return { db, error: 'This visit no longer exists' };
  if (v.status === 'cancelled') return { db, error: 'This visit was cancelled' };
  if (billClosed(v) && !can(db, by, 'pay.edit')) return { db, error: 'Your role can’t change a bill after payment' };
  const next = { ...v, ...x };
  if (next.discount > visitSub(next)) return { db, error: `The bill can’t be less than the ${inr(next.discount)} discount` };
  return saveVisit(db, next);
};
export const collect = (db: DB, id: string, amount: number, mode: PayMode, discount: number, by: Staff): Out<Visit> => {
  const v = byId(db.visits, id); if (!v) return { db, error: 'This visit no longer exists' };
  if (v.status === 'cancelled') return { db, error: 'This visit was cancelled' };
  if (discount !== v.discount) {
    if (!can(db, by, 'pay.discount')) return { db, error: 'Your role can’t give discounts' };
    if (!roleOf(db, by)?.locked && discount > by.discountLimit) return { db, error: `You can give up to ${inr(by.discountLimit)} off` };
    if (discount > visitSub(v)) return { db, error: 'The discount is more than the bill' };
  }
  const next = { ...v, discount }; const due = visitDue(next);
  if (visitTotal(next) < paidOf(v)) return { db, error: `${inr(paidOf(v))} is already paid, so the discount is too big` };
  if (amount > due) return { db, error: `Only ${inr(due)} is due` };
  if (amount <= 0 && due > 0) return { db, error: 'Enter the amount received' };
  const first = !v.receiptNo; const seq = db.seq.receipt + (first ? 1 : 0);
  const saved: Visit = { ...next, receiptNo: v.receiptNo ?? `${db.settings.receiptPrefix || (db.settings.idPrefix || 'CA') + '-R'}-${pad(seq, 4)}`, payments: amount > 0 ? [...v.payments, { id: uid(), amount, mode, at: new Date().toISOString(), byId: by.id }] : v.payments };
  const out: DB = { ...db, seq: { ...db.seq, receipt: seq }, visits: put(db.visits, saved) };
  return { db: amount > 0 ? alert(out, 'payment', 'Payment received', `${inr(amount)} by ${mode} from ${byId(db.patients, v.patientId)?.name}`, id) : out, value: saved };
};
export const sell = (db: DB, s: { customer: string; phone: string; patientId?: string; items: SaleItem[]; discount: number; paid: number; mode: PayMode; notes: string }, by: Staff): Out<Sale> => {
  if (!s.items.length) return { db, error: 'Add at least one product' };
  for (const i of s.items) {
    const p = byId(db.products, i.productId);
    if (!p || p.archived) return { db, error: `${i.name} is no longer sold` };
    if (i.qty <= 0) return { db, error: `Enter how many ${i.name} to sell` };
    if (i.qty > p.stock) return { db, error: `Only ${p.stock} ${p.unit} of ${p.name} in stock` };
  }
  if (s.discount > saleSub(s)) return { db, error: 'The discount is more than the bill' };
  if (s.discount > 0 && !can(db, by, 'pay.discount')) return { db, error: 'Your role can’t give discounts' };
  if (s.discount > 0 && !roleOf(db, by)?.locked && s.discount > by.discountLimit) return { db, error: `You can give up to ${inr(by.discountLimit)} off` };
  if (s.paid > saleTotal(s)) return { db, error: `The total is only ${inr(saleTotal(s))}` };
  if (s.phone && !validPhone(s.phone)) return { db, error: 'Enter a 10-digit phone number, or leave it empty' };
  if (s.paid < saleTotal(s) && !s.customer.trim()) return { db, error: 'Enter a name so you know who owes the balance' };
  const seq = db.seq.sale + 1, at = new Date().toISOString();
  const sale: Sale = { id: uid(), no: `${db.settings.idPrefix || 'CA'}-P-${pad(seq, 4)}`, day: dayOf(), at, customer: s.customer.trim() || 'Walk-in customer', phone: cleanPhone(s.phone), patientId: s.patientId, items: s.items, discount: s.discount, notes: s.notes, payments: s.paid > 0 ? [{ id: uid(), amount: s.paid, mode: s.mode, at, byId: by.id }] : [] };
  return { db: { ...db, seq: { ...db.seq, sale: seq }, sales: [...db.sales, sale], products: db.products.map(p => { const q = s.items.filter(i => i.productId === p.id).reduce((a, i) => a + i.qty, 0); return q ? { ...p, stock: r2(p.stock - q) } : p; }) }, value: sale };
};
export const paySale = (db: DB, id: string, amount: number, mode: PayMode, by: Staff): Out<Sale> => {
  const s = byId(db.sales, id); if (!s) return { db, error: 'This sale no longer exists' };
  if (amount <= 0) return { db, error: 'Enter the amount received' };
  if (amount > saleDue(s)) return { db, error: `Only ${inr(saleDue(s))} is due` };
  const next = { ...s, payments: [...s.payments, { id: uid(), amount, mode, at: new Date().toISOString(), byId: by.id }] };
  return { db: { ...db, sales: put(db.sales, next) }, value: next };
};
export const deletePatient = (db: DB, id: string): Out => {
  const mine = db.visits.filter(v => v.patientId === id);
  if (mine.some(v => v.payments.length) || db.sales.some(s => s.patientId === id)) return { db, error: 'This patient has payments on record, so they can’t be deleted' };
  return { db: { ...db, patients: db.patients.filter(p => p.id !== id), visits: db.visits.filter(v => v.patientId !== id), notices: db.notices.filter(x => !mine.some(v => v.id === x.visitId)) } };
};
export const saveStaff = (db: DB, s: Staff): Out<Staff> => {
  if (!s.name.trim()) return { db, error: 'Enter a name' };
  if (!validPhone(s.phone)) return { db, error: 'Enter a 10-digit phone number' };
  if (db.staff.some(x => x.id !== s.id && x.phone === cleanPhone(s.phone))) return { db, error: 'Someone else already uses this phone number' };
  if (!byId(db.roles, s.roleId)) return { db, error: 'Choose a role' };
  const staff = put(db.staff, { ...s, name: s.name.trim(), phone: cleanPhone(s.phone) });
  if (!staff.some(x => x.active && byId(db.roles, x.roleId)?.locked)) return { db, error: 'The clinic needs at least one active admin' };
  return { db: { ...db, staff }, value: s };
};
export const saveRole = (db: DB, r: Role): Out<Role> => {
  if (!r.name.trim()) return { db, error: 'Enter a role name' };
  if (db.roles.some(x => x.id !== r.id && x.name.toLowerCase() === r.name.trim().toLowerCase())) return { db, error: 'There is already a role with this name' };
  if (byId(db.roles, r.id)?.locked) return { db, error: 'The admin role can’t be changed' };
  return { db: { ...db, roles: put(db.roles, { ...r, name: r.name.trim() }) }, value: r };
};
export const deleteRole = (db: DB, id: string): Out => {
  if (byId(db.roles, id)?.locked) return { db, error: 'The admin role can’t be deleted' };
  const used = db.staff.filter(s => s.roleId === id).length;
  if (used) return { db, error: `${used} staff ${used > 1 ? 'have' : 'has'} this role. Give them another role first` };
  return { db: { ...db, roles: db.roles.filter(r => r.id !== id) } };
};
export const upsert = <K extends 'treatments' | 'products' | 'patients'>(db: DB, key: K, item: DB[K][number]): Out => ({ db: { ...db, [key]: put(db[key] as { id: string }[], item) } as DB });

// ---- reports ----
/** Collections count on the day the money came in, not the day of the visit. */
export const report = (db: DB, range: [string, string]) => {
  const visits = db.visits.filter(v => v.status !== 'cancelled' && within(v.day, range));
  const sales = db.sales.filter(s => within(s.day, range));
  const modes: Record<PayMode, number> = { Cash: 0, UPI: 0, Card: 0, Other: 0 };
  let visitMoney = 0, saleMoney = 0;
  db.visits.forEach(v => v.payments.forEach(p => { if (within(dayOf(p.at), range)) { modes[p.mode] = r2(modes[p.mode] + p.amount); visitMoney = r2(visitMoney + p.amount); } }));
  db.sales.forEach(s => s.payments.forEach(p => { if (within(dayOf(p.at), range)) { modes[p.mode] = r2(modes[p.mode] + p.amount); saleMoney = r2(saleMoney + p.amount); } }));
  const top: Record<string, { name: string; qty: number; amount: number }> = {};
  sales.forEach(s => s.items.forEach(i => { const t = (top[i.productId] ??= { name: i.name, qty: 0, amount: 0 }); t.qty += i.qty; t.amount = r2(t.amount + i.qty * i.price); }));
  const seen = new Set(visits.map(v => v.patientId)); const fresh = new Set(visits.filter(v => v.isNew).map(v => v.patientId));
  const follow = db.visits.filter(v => v.followUp && within(v.followUp, range));
  return {
    visits, sales, modes, visitMoney, saleMoney, total: r2(visitMoney + saleMoney), patients: seen.size, newPatients: fresh.size, returning: seen.size - fresh.size,
    pending: r2(visits.filter(v => owes(db, v)).reduce((s, v) => s + visitDue(v), 0) + sales.reduce((s, x) => s + saleDue(x), 0)),
    discounts: r2(visits.reduce((s, v) => s + v.discount, 0) + sales.reduce((s, x) => s + x.discount, 0)),
    saleTotal: r2(sales.reduce((s, x) => s + saleTotal(x), 0)),
    profit: r2(sales.reduce((s, x) => s + saleTotal(x) - x.items.reduce((a, i) => a + i.qty * i.cost, 0), 0)),
    followDue: follow.filter(v => !v.followDone).length, followDone: follow.filter(v => v.followDone).length,
    top: Object.values(top).sort((a, b) => b.amount - a.amount).slice(0, 5),
  };
};
