import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { addDays, dayOf, fmtDay, inr, lowStock, num, uid, upsert } from '../lib/logic';
import { listPdf, sharePdf } from '../lib/pdf';
import { toast, useStore } from '../lib/store';
import type { Product } from '../lib/types';
import { Btn, Card, Chips, DateField, Empty, Field, NoAccess, s, Screen, Search, Sheet, Stat, Tag, Txt } from '../lib/ui';
type Form = Omit<Product, 'price' | 'cost' | 'gst' | 'low' | 'stock'> & { price: string; cost: string; gst: string; low: string; stock: string };
const CATS = ['Supplement', 'Herbal', 'Wellness', 'Ointment', 'Oil or tonic', 'Device', 'Other'], UNITS = ['bottle', 'strip', 'box', 'tube', 'packet', 'piece'];
const blank = (): Form => ({ id: uid(), name: '', category: 'Supplement', unit: 'bottle', price: '', cost: '', gst: '', low: '5', stock: '', sku: '', batch: '', note: '', archived: false });
const dec = (x: string) => x.replace(/[^\d.]/g, '');
export default function Products() {
  const { db, can, act } = useStore(); const r = useRouter(); const [q, setQ] = useState(''); const [f, setF] = useState<'all' | 'low' | 'out' | 'exp' | 'old'>('all'); const [form, setForm] = useState<Form>(); const [tried, setTried] = useState(false); const [re, setRe] = useState<{ p: Product; n: string }>();
  if (!can('stock.view')) return <NoAccess title="Products and stock" />;
  const live = db.products.filter(p => !p.archived), soon = addDays(dayOf(), 60), k = q.trim().toLowerCase(), edit = can('stock.edit');
  const list = db.products.filter(p => (f === 'old' ? p.archived : !p.archived) && (f === 'low' ? lowStock(p) && p.stock > 0 : f === 'out' ? p.stock <= 0 : f === 'exp' ? !!p.expiry && p.expiry <= soon : true) && (!k || `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(k))).sort((a, b) => a.name.localeCompare(b.name));
  const up = (x: Partial<Form>) => setForm({ ...form!, ...x }); const exists = !!form && db.products.some(p => p.id === form.id);
  const save = () => { setTried(true); if (!form || !form.name.trim() || !num(form.price)) return; act(d => upsert(d, 'products', { ...form, name: form.name.trim(), price: num(form.price), cost: num(form.cost), gst: num(form.gst), low: num(form.low), stock: num(form.stock) })); setForm(undefined); toast('Product saved'); };
  const pdf = () => sharePdf(listPdf(db, 'Stock list', fmtDay(dayOf()), ['Product', 'Category', 'Stock', 'Price', 'Value', 'Expiry'], live.map(p => [p.name + (lowStock(p) ? ' (low)' : ''), p.category, `${p.stock} ${p.unit}`, inr(p.price), inr(p.stock * p.price), p.expiry ? fmtDay(p.expiry) : '']), [2, 3, 4], [['Stock value at selling price', inr(live.reduce((a, p) => a + p.stock * p.price, 0))]]));
  return (
    <Screen title="Products and stock" footer={edit || can('sales.create') ? <View style={{ flexDirection: 'row', gap: 8 }}>{edit && <Btn style={{ flex: 1 }} kind={can('sales.create') ? 'soft' : 'main'} icon="plus" label="Add product" onPress={() => { setTried(false); setForm(blank()); }} />}{can('sales.create') && <Btn style={{ flex: 1 }} icon="basket-outline" label="Sell" onPress={() => r.push('/sell')} />}</View> : undefined}>
      <View style={s.wrap}><Stat label="Products" value={live.length} /><Stat label="Value at selling price" value={inr(live.reduce((a, p) => a + p.stock * p.price, 0))} t="brand" /></View>
      <Search value={q} onChange={setQ} placeholder="Product, code or category" /><Chips options={[{ v: 'all', label: 'All' }, { v: 'low', label: 'Running low' }, { v: 'out', label: 'Out of stock' }, { v: 'exp', label: 'Expiring in 60 days' }, { v: 'old', label: 'Not sold any more' }]} value={f} onChange={setF} />
      {live.length > 0 && <Btn small kind="line" icon="file-pdf-box" label="Share stock list" onPress={pdf} />}
      {!list.length && <Empty icon="package-variant-closed" title={db.products.length ? 'Nothing here' : 'No products yet'} body={db.products.length ? undefined : 'Add what you sell to track stock and bill it.'} />}
      {list.map(p => <Card key={p.id}><View style={s.between}><View style={{ flex: 1 }}><Txt bold>{p.name}</Txt><Txt v="small">{[p.category, p.sku, p.expiry && `expires ${fmtDay(p.expiry)}`].filter(Boolean).join(' · ')}</Txt></View><View style={{ alignItems: 'flex-end', gap: 4 }}><Txt bold>{inr(p.price)}</Txt><Tag label={p.stock <= 0 ? 'Out of stock' : `${p.stock} ${p.unit}`} t={p.stock <= 0 ? 'bad' : lowStock(p) ? 'gold' : 'good'} /></View></View>
        {edit && <View style={s.wrap}>{!p.archived && <Btn small kind="soft" icon="plus" label="Restock" onPress={() => setRe({ p, n: '' })} />}<Btn small kind="line" label="Edit" onPress={() => { setTried(false); setForm({ ...p, price: String(p.price), cost: String(p.cost || ''), gst: String(p.gst || ''), low: String(p.low), stock: String(p.stock) }); }} /><Btn small kind="line" label={p.archived ? 'Sell again' : 'Stop selling'} onPress={() => act(d => upsert(d, 'products', { ...p, archived: !p.archived }))} /></View>}</Card>)}
      <Sheet open={!!re} onClose={() => setRe(undefined)} title={`Restock ${re?.p.name ?? ''}`} footer={re && <Btn label="Add to stock" disabled={!num(re.n)} onPress={() => { act(d => { const p = d.products.find(x => x.id === re.p.id)!; return upsert(d, 'products', { ...p, stock: p.stock + num(re.n) }); }); setRe(undefined); }} />}>{re && <Field label={`How many ${re.p.unit} came in`} value={re.n} onChangeText={n => setRe({ ...re, n: dec(n) })} keyboardType="decimal-pad" autoFocus hint={`${re.p.stock} now, ${re.p.stock + num(re.n)} after`} />}</Sheet>
      <Sheet open={!!form} onClose={() => setForm(undefined)} title={exists ? 'Edit product' : 'Add product'} footer={<Btn label="Save product" onPress={save} />}>{form && <>
        <Field label="Product name" value={form.name} onChangeText={name => up({ name })} error={tried && !form.name.trim() ? 'Enter a name' : ''} /><Chips label="Category" options={CATS} value={form.category} onChange={category => up({ category })} /><Chips label="Sold by" options={UNITS} value={form.unit} onChange={unit => up({ unit })} />
        <View style={{ flexDirection: 'row', gap: 12 }}><Field style={{ flex: 1 }} label="Selling price" prefix="₹" value={form.price} onChangeText={x => up({ price: dec(x) })} keyboardType="decimal-pad" error={tried && !num(form.price) ? 'Enter a price' : ''} hint="GST included" /><Field style={{ flex: 1 }} label="What it cost you" prefix="₹" value={form.cost} onChangeText={x => up({ cost: dec(x) })} keyboardType="decimal-pad" /></View>
        <View style={{ flexDirection: 'row', gap: 12 }}><Field style={{ flex: 1 }} label={exists ? 'Stock now' : 'Opening stock'} value={form.stock} onChangeText={x => up({ stock: dec(x) })} keyboardType="decimal-pad" /><Field style={{ flex: 1 }} label="Warn me at" value={form.low} onChangeText={x => up({ low: dec(x) })} keyboardType="decimal-pad" /></View>
        <View style={{ flexDirection: 'row', gap: 12 }}><Field style={{ flex: 1 }} label="GST %" value={form.gst} onChangeText={x => up({ gst: dec(x) })} keyboardType="decimal-pad" /><Field style={{ flex: 1 }} label="Batch" value={form.batch} onChangeText={batch => up({ batch })} /></View>
        <Field label="Product code" value={form.sku} onChangeText={sku => up({ sku })} autoCapitalize="characters" /><DateField label="Expiry date" value={form.expiry} onChange={expiry => up({ expiry })} /><Field label="How to use" value={form.note} onChangeText={note => up({ note })} multiline /></>}</Sheet>
    </Screen>
  );
}
