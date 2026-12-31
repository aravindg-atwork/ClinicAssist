import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { byId, dayOf, fmtDay, fmtTime, inr, paidOf, payState, saleDue, saleSub, saleTotal, visitDue, visitSub, visitTotal } from './logic';
import { saleLogo } from './receipt';
import { filled, readLabs, SHEET, type SheetField } from './sheet';
import { toast } from './store';
import type { DB, Patient, Sale, Visit } from './types';

const e = (x: unknown) => String(x ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
const shell = (db: DB, title: string, body: string, logo = db.settings.logo) => {
  const s = db.settings, col = /^#[0-9a-f]{6}$/i.test(s.pdf.color) ? s.pdf.color : '#0F766E';
  return `<!doctype html><html><head><meta charset="utf-8"><title>${e(title)}</title><style>
  @page{margin:28px}*{box-sizing:border-box}body{font:13px -apple-system,Helvetica,Arial,sans-serif;color:#17211E;margin:0}header{display:flex;gap:14px;align-items:center;border-bottom:3px solid ${col};padding-bottom:14px;margin-bottom:18px}
  header img{width:60px;height:60px;object-fit:contain}h1{font-size:20px;margin:0;color:${col}}h2{font-size:17px;margin:0 0 12px}h3{font-size:13px;color:${col};margin:18px 0 6px}p{margin:2px 0}.m{color:#5B6762}
  table{width:100%;border-collapse:collapse}th{text-align:left;font-size:11px;color:#5B6762;border-bottom:1px solid #999;padding:6px}td{padding:7px 6px;border-bottom:1px solid #E3E0D6;vertical-align:top}.r{text-align:right}.t td{font-weight:700;border:0}.two{display:flex;justify-content:space-between;gap:24px;margin-bottom:14px}footer{margin-top:28px;color:#5B6762;text-align:center}tr{page-break-inside:avoid}</style></head><body>
  ${s.pdf.showHeader ? `<header>${logo ? `<img src="${e(logo)}">` : ''}<div><h1>${e(s.clinicName)}</h1><p class="m">${e([s.clinicType, s.address].filter(Boolean).join(' · '))}</p><p class="m">${e([s.phone, s.email, s.regNo && `Reg. ${s.regNo}`].filter(Boolean).join(' · '))}</p></div></header>` : ''}
  <h2>${e(title)}</h2>${body}<footer>${e(s.pdf.footer)}</footer></body></html>`;
};
const table = (head: string[], rows: (string | number)[][], right: number[] = []) => `<table><tr>${head.map((h, i) => `<th class="${right.includes(i) ? 'r' : ''}">${e(h)}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map((x, i) => `<td class="${right.includes(i) ? 'r' : ''}">${e(x)}</td>`).join('')}</tr>`).join('')}</table>`;
const totals = (rows: [string, number][]) => `<table style="width:50%;margin-left:auto">${rows.map(([k, v], i) => `<tr class="${i === rows.length - 1 ? 't' : ''}"><td>${e(k)}</td><td class="r">${inr(v)}</td></tr>`).join('')}</table>`;
const who = (p?: Patient) => p ? `<p><b>${e(p.name)}</b></p><p class="m">${e([p.code, p.age && `${p.age} yrs`, p.gender, p.phone].filter(Boolean).join(' · '))}</p>` : '';

export const visitReceipt = (db: DB, v: Visit) => {
  const doc = byId(db.staff, v.doctorId);
  return shell(db, `Receipt ${v.receiptNo ?? ''}`, `<div class="two"><div>${who(byId(db.patients, v.patientId))}</div><div class="r"><p>${fmtDay(v.day)}</p>${db.settings.pdf.showDoctor && doc ? `<p class="m">${e(doc.name)}${doc.designation ? ', ' + e(doc.designation) : ''}</p>` : ''}</div></div>
  ${table(['Item', 'Amount'], [...(v.fee ? [['Consultation', inr(v.fee)]] : []), ...v.treatments.map(t => [t.name, inr(t.price)])], [1])}
  ${totals([['Subtotal', visitSub(v)], ...(v.discount ? [['Discount', -v.discount] as [string, number]] : []), ['Total', visitTotal(v)], ...v.payments.map(p => [`Paid by ${p.mode}, ${fmtDay(dayOf(p.at))}`, p.amount] as [string, number]), ['Balance', visitDue(v)]])}`);
};
export const saleReceipt = (db: DB, x: Sale) => shell(db, `Product receipt ${x.no}`, `<div class="two"><div><p><b>${e(x.customer)}</b></p><p class="m">${e(x.phone)}</p></div><div class="r"><p>${fmtDay(x.day)}, ${fmtTime(x.at)}</p></div></div>
  ${table(['Product', 'Qty', 'Price', 'GST included', 'Amount'], x.items.map(i => [i.name, `${i.qty} ${i.unit}`, inr(i.price), i.gst ? `${i.gst}%` : '–', inr(i.qty * i.price)]), [1, 2, 3, 4])}
  ${totals([['Subtotal', saleSub(x)], ...(x.discount ? [['Discount', -x.discount] as [string, number]] : []), ['Total', saleTotal(x)], ['Paid', paidOf(x)], ['Balance', saleDue(x)]])}`, saleLogo(db, x));
export const prescription = (db: DB, v: Visit) => {
  const p = byId(db.patients, v.patientId), doc = byId(db.staff, v.doctorId);
  const part = (h: string, x: string) => x ? `<h3>${h}</h3><p>${e(x).replace(/\n/g, '<br>')}</p>` : '';
  return shell(db, 'Prescription', `<div class="two"><div>${who(p)}${p?.allergies ? `<p><b>Allergies: ${e(p.allergies)}</b></p>` : ''}</div><div class="r"><p>${fmtDay(v.day)}</p></div></div>${part('Complaint', v.complaint)}${part('Diagnosis', v.diagnosis)}
  ${v.rx.length ? '<h3>Medicines</h3>' + table(['Medicine', 'Dose', 'For', 'Note'], v.rx.map(r => [r.name, r.dose, r.days, r.note])) : ''}${v.treatments.length ? part('Treatments', v.treatments.map(t => t.name).join(', ')) : ''}${part('Advice', v.advice)}${v.followUp ? part('Next visit', fmtDay(v.followUp)) : ''}
  <p style="margin-top:56px" class="r"><b>${e(doc?.name)}</b><br><span class="m">${e(doc?.designation)}</span></p>`);
};
const answer = (f: SheetField, v: string) => f.kind === 'labs' ? readLabs(v).filter(r => r.test || r.result).map(r => [r.test, r.result, r.date && `(${r.date})`].filter(Boolean).join(' ')).join('; ') : f.kind === 'pain' ? `${v} out of 10` : v;
export const caseSheet = (db: DB, p: Patient) => shell(db, 'Case sheet', who(p) + SHEET.map(sec => { const f = sec.groups.flatMap(g => g.fields).filter(x => filled(p.sheet[x.key])); return f.length ? `<h3>${e(sec.title)}</h3>${table(['', ''], f.map(x => [x.label, answer(x, p.sheet[x.key])]))}` : ''; }).join(''));
export const listPdf = (db: DB, title: string, note: string, head: string[], rows: (string | number)[][], right: number[] = [], sums: [string, string][] = []) => shell(db, title, `<p class="m" style="margin-bottom:12px">${e(note)}</p>${sums.map(([k, v]) => `<p>${e(k)}: <b>${e(v)}</b></p>`).join('')}<br>${rows.length ? table(head, rows, right) : '<p>Nothing to list.</p>'}`);
export const payLabel = (v: Visit) => payState(visitTotal(v), paidOf(v));

export const sharePdf = async (html: string) => {
  try {
    if (Platform.OS === 'web') { const w = window.open('', '_blank'); w?.document.write(html); w?.document.close(); return; }
    const { uri } = await Print.printToFileAsync({ html });
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { UTI: 'com.adobe.pdf', mimeType: 'application/pdf' }); else toast('Sharing isn’t available on this phone', true);
  } catch { toast('The PDF couldn’t be made. Try again.', true); }
};
