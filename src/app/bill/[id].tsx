import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Image, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { billClosed, byId, collect, dayOf, editBill, fill, fmtDay, inr, num, paidOf, payState, saveVisit, uid, visitDue, visitSub, visitTotal } from '../../lib/logic';
import { sharePdf, visitReceipt } from '../../lib/pdf';
import { dropPhotos, keepPhoto, photoUri } from '../../lib/photos';
import { pickPhoto } from '../../lib/pick';
import { Receipt } from '../../lib/ReceiptView';
import { visitBill } from '../../lib/receipt';
import { toast, useStore } from '../../lib/store';
import { useTheme } from '../../lib/theme';
import type { PayMode, Visit } from '../../lib/types';
import { Btn, Card, Chips, confirm, ErrorNote, Field, IconBtn, Line, Missing, NoAccess, s, Screen, Section, Sheet, Tag, Txt, whatsapp } from '../../lib/ui';
export default function Bill() {
  const { id } = useLocalSearchParams<{ id: string }>(); const { db, me, can, act } = useStore(); const c = useTheme(); const v = byId(db.visits, id), p = byId(db.patients, v?.patientId);
  const [disc, setDisc] = useState(v?.discount ? String(v.discount) : ''); const [amt, setAmt] = useState<string>(); const [mode, setMode] = useState<PayMode>('Cash'); const [err, setErr] = useState(''); const [edit, setEdit] = useState(false);
  if (!can('pay.view') && !can('pay.collect')) return <NoAccess title="Bill" />; if (!v) return <Missing title="Bill" />;
  const draft = { ...v, discount: num(disc) }, due = visitDue(draft), amount = amt === undefined ? due : num(amt), settled = visitDue(v) === 0 && !!v.receiptNo;
  const pay = () => { const o = act(d => collect(d, id, amount, mode, num(disc), me!), true); if (o.error) return setErr(o.error); setErr(''); setAmt(undefined); toast(amount > 0 ? `${inr(amount)} received` : 'Bill closed'); };
  const state = payState(visitTotal(v), paidOf(v)), pdf = () => sharePdf(visitReceipt(db, v)), canEdit = v.status === 'done' && (billClosed(v) ? can('pay.edit') : can('pay.collect'));
  return (
    <Screen title={v.receiptNo ? `Receipt ${v.receiptNo}` : 'Bill'} footer={!settled && can('pay.collect') ? <><ErrorNote text={err} /><Btn icon="cash-check" label={due > 0 ? `Receive ${inr(amount)}` : 'Close with nothing to pay'} onPress={pay} /></> : undefined}>
      {settled ? <Receipt b={visitBill(db, v)} onPdf={pdf} /> : <>
        <Card><Txt v="head">{p?.name ?? 'Deleted patient'}</Txt><Txt v="sub">{p?.code} · {fmtDay(v.day)} · {byId(db.staff, v.doctorId)?.name}</Txt><Tag label={state} t={state === 'Paid' ? 'good' : 'warm'} /></Card>
        <Card>{v.fee > 0 && <Line label="Consultation" value={inr(v.fee)} />}{v.treatments.map(t => <Line key={t.id} label={t.name} value={inr(t.price)} />)}{visitSub(v) === 0 && <Txt v="sub">Nothing was charged for this visit.</Txt>}{draft.discount > 0 && <Line label="Discount" value={inr(-draft.discount)} />}<Line bold label="Total" value={inr(visitTotal(draft))} />{v.payments.map(x => <Line key={x.id} label={`${x.mode}, ${fmtDay(dayOf(x.at))}`} value={inr(x.amount)} color={c.good} />)}{paidOf(v) > 0 && <Line bold label="Balance" value={inr(due)} color={due ? c.warm : c.good} />}</Card></>}
      {!settled && can('pay.collect') && due + num(disc) > 0 && <Section title="Take payment">{can('pay.discount') && <Field label="Discount" prefix="₹" value={disc} onChangeText={x => { setDisc(x.replace(/[^\d.]/g, '')); setErr(''); setAmt(undefined); }} keyboardType="decimal-pad" />}<Field label="Amount received" prefix="₹" value={amt ?? String(due)} onChangeText={x => { setAmt(x.replace(/[^\d.]/g, '')); setErr(''); }} keyboardType="decimal-pad" hint={amount < due ? `${inr(due - amount)} will stay due` : undefined} /><Chips wrap label="Paid by" options={['Cash', 'UPI', 'Card', 'Other'] as PayMode[]} value={mode} onChange={setMode} /></Section>}
      {p && visitDue(v) > 0 && <Btn kind="soft" icon="whatsapp" label="Send a payment reminder" onPress={() => whatsapp(p.phone, fill(db.settings.wa.due, { patient: p.name, clinic: db.settings.clinicName, amount: inr(visitDue(v)), phone: db.settings.phone }))} />}
      {!settled && v.receiptNo && <Btn kind="line" icon="file-pdf-box" label="Share receipt so far" onPress={pdf} />}
      {canEdit && <Btn kind="line" icon="pencil-outline" label="Change what was charged" onPress={() => setEdit(true)} />}
      <BillPhotos v={v} />
      {edit && <EditBill v={v} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); setAmt(undefined); setErr(''); }} />}
    </Screen>
  );
}
function EditBill({ v, onClose, onSaved }: { v: Visit; onClose: () => void; onSaved: () => void }) {
  const { me, act } = useStore(); const [fee, setFee] = useState(String(v.fee)); const [items, setItems] = useState(() => v.treatments.map(t => ({ ...t, price: String(t.price) }))); const [err, setErr] = useState('');
  const up = (id: string, x: Partial<(typeof items)[number]>) => { setErr(''); setItems(items.map(i => i.id === id ? { ...i, ...x } : i)); }; const dec = (x: string) => x.replace(/[^\d.]/g, '');
  const save = () => { if (items.some(i => !i.name.trim())) return setErr('Give every item a name'); const o = act(d => editBill(d, v.id, { fee: num(fee), treatments: items.map(i => ({ id: i.id, name: i.name.trim(), price: num(i.price) })) }, me!), true); if (o.error) return setErr(o.error); toast('Bill changed'); onSaved(); };
  return <Sheet open onClose={onClose} title="Change what was charged" footer={<><ErrorNote text={err} /><Btn label="Save changes" onPress={save} /></>}>
    <Field label="Consultation fee" prefix="₹" value={fee} onChangeText={x => { setErr(''); setFee(dec(x)); }} keyboardType="decimal-pad" />
    {items.map(i => <View key={i.id} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}><Field style={{ flex: 1 }} label="Item" value={i.name} onChangeText={name => up(i.id, { name })} /><Field style={{ width: 110 }} label="Price" prefix="₹" value={i.price} onChangeText={x => up(i.id, { price: dec(x) })} keyboardType="decimal-pad" /><IconBtn icon="trash-can-outline" label={`Remove ${i.name || 'this item'}`} onPress={() => { setErr(''); setItems(items.filter(x => x.id !== i.id)); }} /></View>)}
    <Btn small kind="soft" icon="plus" label="Add an item" onPress={() => setItems([...items, { id: uid(), name: '', price: '' }])} />{v.payments.length > 0 && <Txt v="small">{inr(paidOf(v))} is already paid, so the bill can’t go below that.</Txt>}</Sheet>;
}
function BillPhotos({ v }: { v: Visit }) {
  const { db, can, act } = useStore(); const c = useTheme(), i = useSafeAreaInsets(); const [big, setBig] = useState<string>(); const list = v.photos ?? [], see = can('photos.view'), add = can('photos.add'); if (!add && !(see && list.length)) return null;
  const set = (f: (x: string[]) => string[]) => act(d => { const cur = byId(d.visits, v.id)!; return saveVisit(d, { ...cur, photos: f(cur.photos ?? []) }); });
  const pick = async (from: 'camera' | 'library') => { try { const x = await pickPhoto(from, { width: 1200 }); if (!x) return; const ref = await keepPhoto(x); set(l => [...l, ref]); toast('Photo added'); } catch { toast('The photo couldn’t be saved. Free up space and try again.', true); } };
  return <Section title="Bill photos">
    {see && list.length > 0 ? <View style={s.wrap}>{list.map((x, n) => <Pressable key={x} accessibilityRole="button" accessibilityLabel={`Open photo ${n + 1}`} onPress={() => setBig(x)}><Image source={{ uri: photoUri(x) }} style={{ width: 92, height: 92, borderRadius: 14, backgroundColor: c.raised }} /></Pressable>)}</View> : <Txt v="sub">{list.length ? `${list.length} added. Your role can’t open them.` : 'Keep a picture of a paper bill or a payment slip.'}</Txt>}
    {add && <View style={s.wrap}><Btn small kind="soft" icon="camera-outline" label="Camera" onPress={() => pick('camera')} /><Btn small kind="soft" icon="image-outline" label="Gallery" onPress={() => pick('library')} /></View>}
    <Modal visible={!!big} transparent animationType="fade" onRequestClose={() => setBig(undefined)} statusBarTranslucent navigationBarTranslucent><View style={{ flex: 1, backgroundColor: '#000', paddingTop: i.top, paddingBottom: i.bottom }}><View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 8 }}><IconBtn icon="close" label="Close photo" color="#fff" onPress={() => setBig(undefined)} />{add && <IconBtn icon="trash-can-outline" label="Delete photo" color="#fff" onPress={() => confirm('Delete this photo?', `It will be removed from ${byId(db.patients, v.patientId)?.name ?? 'this patient'}’s bill.`, 'Delete', () => { const x = big!; setBig(undefined); if (!set(l => l.filter(y => y !== x)).error) dropPhotos([x]); })} />}</View>{big && <Image accessibilityLabel="Bill photo" source={{ uri: photoUri(big) }} resizeMode="contain" style={{ flex: 1 }} />}</View></Modal>
  </Section>;
}
