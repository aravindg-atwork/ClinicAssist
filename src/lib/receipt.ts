import { byId, dayOf, fmtDay, inr, paidOf, payState, saleDue, saleSub, saleTotal, visitDue, visitSub, visitTotal } from './logic';
import type { DB, Sale, Visit } from './types';
export interface Bill { no: string; day: string; name: string; info: string; phone: string; doctor?: string; logo?: string; items: [string, number][]; sums: [string, number][]; paid: [string, number][]; total: number; due: number; state: string; note?: string }
/** Walk-in product sales can carry their own logo. Patients always see the clinic's. */
export const saleLogo = (db: DB, x: Sale) => (x.patientId ? undefined : db.settings.shopLogo) ?? db.settings.logo;
const paid = (x: Visit | Sale): [string, number][] => x.payments.map(p => [`Paid by ${p.mode}, ${fmtDay(dayOf(p.at))}`, p.amount]);
export const visitBill = (db: DB, v: Visit): Bill => {
  const p = byId(db.patients, v.patientId), doc = byId(db.staff, v.doctorId);
  return { no: v.receiptNo ?? '', day: v.day, name: p?.name ?? 'Deleted patient', info: p?.code ?? '', phone: p?.phone ?? '', doctor: db.settings.pdf.showDoctor ? doc?.name : undefined, logo: db.settings.logo,
    items: [...(v.fee ? [['Consultation', v.fee] as [string, number]] : []), ...v.treatments.map(t => [t.name, t.price] as [string, number])],
    sums: [...(v.discount ? [['Subtotal', visitSub(v)], ['Discount', -v.discount]] as [string, number][] : [])], paid: paid(v), total: visitTotal(v), due: visitDue(v), state: payState(visitTotal(v), paidOf(v)) };
};
export const saleBill = (db: DB, x: Sale): Bill => ({ no: x.no, day: x.day, name: x.customer, info: '', phone: x.phone, logo: saleLogo(db, x),
  items: x.items.map(i => [`${i.name}, ${i.qty} ${i.unit}`, i.qty * i.price]), sums: [...(x.discount ? [['Subtotal', saleSub(x)], ['Discount', -x.discount]] as [string, number][] : [])], paid: paid(x), total: saleTotal(x), due: saleDue(x), state: payState(saleTotal(x), paidOf(x)), note: x.notes || undefined });
/** The receipt as plain text, for copying and WhatsApp. */
export const billText = (db: DB, b: Bill) => {
  const s = db.settings, line = ([k, v]: [string, number]) => `${k}: ${inr(v)}`;
  const parts = [
    [s.clinicName, s.address, s.phone],
    [`Receipt ${b.no}`, fmtDay(b.day), [b.name, b.info].filter(Boolean).join(', '), b.doctor && `Seen by ${b.doctor}`],
    b.items.map(line),
    [...b.sums.map(line), `Total: ${inr(b.total)}`, ...b.paid.map(line), b.due > 0 && `Still to pay: ${inr(b.due)}`],
    [s.pdf.footer],
  ];
  return parts.map(p => p.filter(Boolean).join('\n')).filter(Boolean).join('\n\n');
};
