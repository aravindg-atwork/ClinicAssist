import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Image, View } from 'react-native';
import { addDays, dayOf, fmtDay, fmtTime, inr, lowStock, num, paidOf, payState, report, saleTotal, uid, upsert, within } from '../lib/logic';
import { listPdf, sharePdf } from '../lib/pdf';
import { PeriodPicker, pickRange, rangeText, startPick } from '../lib/PeriodPicker';
import { dropPhotos, keepPhoto, photoUri } from '../lib/photos';
import { pickPhoto } from '../lib/pick';
import { toast, useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import type { Product } from '../lib/types';
import { Btn, Card, Chips, DateField, Empty, Field, Icon, Line, NoAccess, Row, s, Screen, Search, Section, Sheet, Stat, Tag, Txt } from '../lib/ui';
type Tab = 'stock' | 'sales' | 'reports';
type Form = Omit<Product, 'price' | 'cost' | 'gst' | 'low' | 'stock'> & { price: string; cost: string; gst: string; low: string; stock: string };
const CATS = ['Supplement', 'Herbal', 'Wellness', 'Ointment', 'Oil or tonic', 'Device', 'Other'], UNITS = ['bottle', 'strip', 'box', 'tube', 'packet', 'jar', 'piece'];
const blank = (): Form => ({ id: uid(), name: '', category: 'Supplement', unit: 'bottle', price: '', cost: '', gst: '', low: '5', stock: '', sku: '', batch: '', note: '', archived: false });
const dec = (x: string) => x.replace(/[^\d.]/g, '');
const Photo = ({ p, size = 52 }: { p?: string; size?: number }) => { const c = useTheme(); return p ? <Image accessibilityIgnoresInvertColors source={{ uri: photoUri(p) }} style={{ width: size, height: size, borderRadius: 12, backgroundColor: c.raised }} /> : <View style={{ width: size, height: size, borderRadius: 12, backgroundColor: c.brandSoft, alignItems: 'center', justifyContent: 'center' }}><Icon name="package-variant-closed" color={c.brandText} /></View>; };

export default function Products() {
  const { tab: want } = useLocalSearchParams<{ tab?: Tab }>(); const { can } = useStore(); const r = useRouter();
  const tabs = ([['stock', 'Stock', 'stock.view'], ['sales', 'Sales', 'sales.view'], ['reports', 'Reports', 'reports.view']] as [Tab, string, string][]).filter(t => can(t[2]) && (t[0] !== 'reports' || can('stock.view')));
  const [picked, setPicked] = useState<Tab>(want ?? 'stock'); const tab = tabs.find(t => t[0] === picked)?.[0] ?? tabs[0]?.[0]; const [add, setAdd] = useState(0);
  if (!tab) return <NoAccess title="Products and stock" />;
  const sell = can('sales.create'), edit = can('stock.edit') && tab === 'stock';
  return (
    <Screen title="Products and stock" footer={edit || sell ? <View style={{ flexDirection: 'row', gap: 8 }}>{edit && <Btn style={{ flex: 1 }} kind={sell ? 'soft' : 'main'} icon="plus" label="Add product" onPress={() => setAdd(add + 1)} />}{sell && <Btn style={{ flex: 1 }} icon="basket-outline" label="Sell" onPress={() => r.push('/sell')} />}</View> : undefined}>
      {tabs.length > 1 && <Chips options={tabs.map(([v, label]) => ({ v, label }))} value={tab} onChange={setPicked} />}
      {tab === 'stock' ? <Stock add={add} /> : tab === 'sales' ? <Sales /> : <Report />}
    </Screen>
  );
}
function Stock({ add }: { add: number }) {
  const { db, can, act } = useStore(); const [q, setQ] = useState(''); const [f, setF] = useState<'all' | 'low' | 'out' | 'exp' | 'old'>('all'); const [cat, setCat] = useState('All categories'); const [form, setForm] = useState<Form>(); const [tried, setTried] = useState(false); const [busy, setBusy] = useState(false); const [re, setRe] = useState<{ p: Product; n: string }>();
  // The Add button sits in the page's footer, outside this tab.
  const [seen, setSeen] = useState(add); if (seen !== add) { setSeen(add); setTried(false); setForm(blank()); }
  const live = db.products.filter(p => !p.archived), soon = addDays(dayOf(), 60), k = q.trim().toLowerCase(), edit = can('stock.edit'), cats = [...new Set(db.products.map(p => p.category))].sort(), inCat = cats.includes(cat) ? cat : 'All categories';
  const list = db.products.filter(p => (f === 'old' ? p.archived : !p.archived) && (inCat === 'All categories' || p.category === inCat) && (f === 'low' ? lowStock(p) && p.stock > 0 : f === 'out' ? p.stock <= 0 : f === 'exp' ? !!p.expiry && p.expiry <= soon : true) && (!k || `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(k))).sort((a, b) => a.name.localeCompare(b.name));
  const up = (x: Partial<Form>) => setForm(o => o && { ...o, ...x }); const old = form && db.products.find(p => p.id === form.id);
  const save = async () => {
    setTried(true); if (!form || !form.name.trim() || !num(form.price)) return; setBusy(true);
    try {
      const photo = form.photo && await keepPhoto(form.photo); act(d => upsert(d, 'products', { ...form, photo, name: form.name.trim(), price: num(form.price), cost: num(form.cost), gst: num(form.gst), low: num(form.low), stock: num(form.stock) }));
      if (old?.photo !== photo) dropPhotos([old?.photo]); setForm(undefined); toast('Product saved');
    } catch { toast('The photo couldn’t be saved. Free up space, or remove it and try again.', true); } finally { setBusy(false); }
  };
  const photo = async (from: 'camera' | 'library') => { const x = await pickPhoto(from, { width: 500, square: true }); if (x) up({ photo: x }); };
  const pdf = () => sharePdf(listPdf(db, 'Stock list', fmtDay(dayOf()), ['Product', 'Category', 'Stock', 'Price', 'Value', 'Expiry'], live.map(p => [p.name + (lowStock(p) ? ' (low)' : ''), p.category, `${p.stock} ${p.unit}`, inr(p.price), inr(p.stock * p.price), p.expiry ? fmtDay(p.expiry) : '']), [2, 3, 4], [['Stock value at selling price', inr(live.reduce((a, p) => a + p.stock * p.price, 0))]]));
  return <>
    <View style={s.wrap}><Stat label="Products" value={live.length} /><Stat label="Value at selling price" value={inr(live.reduce((a, p) => a + p.stock * p.price, 0))} t="brand" /></View>
    <Search value={q} onChange={setQ} placeholder="Product, code or category" /><Chips options={[{ v: 'all', label: 'All' }, { v: 'low', label: 'Running low' }, { v: 'out', label: 'Out of stock' }, { v: 'exp', label: 'Expiring in 60 days' }, { v: 'old', label: 'Not sold any more' }]} value={f} onChange={setF} />
    {cats.length > 1 && <Chips options={['All categories', ...cats]} value={inCat} onChange={setCat} />}
    {live.length > 0 && <Btn small kind="line" icon="file-pdf-box" label="Share stock list" onPress={pdf} />}
    {!list.length && <Empty icon="package-variant-closed" title={db.products.length ? 'Nothing here' : 'No products yet'} body={db.products.length ? 'Try another filter.' : 'Add what you sell to track stock and bill it.'} />}
    {list.map(p => <Card key={p.id}><View style={s.between}><Photo p={p.photo} /><View style={{ flex: 1 }}><Txt bold>{p.name}</Txt><Txt v="small">{[p.category, p.sku, p.expiry && `expires ${fmtDay(p.expiry)}`].filter(Boolean).join(' · ')}</Txt></View><View style={{ alignItems: 'flex-end', gap: 4 }}><Txt bold>{inr(p.price)}</Txt><Tag label={p.stock <= 0 ? 'Out of stock' : `${p.stock} ${p.unit}`} t={p.stock <= 0 ? 'bad' : lowStock(p) ? 'gold' : 'good'} /></View></View>
      {edit && <View style={s.wrap}>{!p.archived && <Btn small kind="soft" icon="plus" label="Restock" onPress={() => setRe({ p, n: '' })} />}<Btn small kind="line" label="Edit" onPress={() => { setTried(false); setForm({ ...p, price: String(p.price), cost: String(p.cost || ''), gst: String(p.gst || ''), low: String(p.low), stock: String(p.stock) }); }} /><Btn small kind="line" label={p.archived ? 'Sell again' : 'Stop selling'} onPress={() => act(d => upsert(d, 'products', { ...p, archived: !p.archived }))} /></View>}</Card>)}
    <Sheet open={!!re} onClose={() => setRe(undefined)} title={`Restock ${re?.p.name ?? ''}`} footer={re && <Btn label="Add to stock" disabled={!num(re.n)} onPress={() => { act(d => { const p = d.products.find(x => x.id === re.p.id)!; return upsert(d, 'products', { ...p, stock: p.stock + num(re.n) }); }); setRe(undefined); }} />}>{re && <Field label={`How many ${re.p.unit} came in`} value={re.n} onChangeText={n => setRe({ ...re, n: dec(n) })} keyboardType="decimal-pad" autoFocus hint={`${re.p.stock} now, ${re.p.stock + num(re.n)} after`} />}</Sheet>
    <Sheet open={!!form} onClose={() => setForm(undefined)} title={old ? 'Edit product' : 'Add product'} footer={<Btn label="Save product" onPress={save} busy={busy} />}>{form && <>
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}><Photo p={form.photo} size={72} /><View style={{ flex: 1, gap: 8 }}><Txt v="sub" bold>Photo</Txt><View style={s.wrap}><Btn small kind="soft" icon="camera-outline" label="Camera" onPress={() => photo('camera')} /><Btn small kind="soft" icon="image-outline" label="Gallery" onPress={() => photo('library')} />{form.photo && <Btn small kind="line" label="Remove" onPress={() => up({ photo: undefined })} />}</View></View></View>
      <Field label="Product name" value={form.name} onChangeText={name => up({ name })} error={tried && !form.name.trim() ? 'Enter a name' : ''} /><Chips label="Category" options={CATS} value={form.category} onChange={category => up({ category })} /><Chips label="Sold by" options={UNITS} value={form.unit} onChange={unit => up({ unit })} />
      <View style={{ flexDirection: 'row', gap: 12 }}><Field style={{ flex: 1 }} label="Selling price" prefix="₹" value={form.price} onChangeText={x => up({ price: dec(x) })} keyboardType="decimal-pad" error={tried && !num(form.price) ? 'Enter a price' : ''} hint="GST included" /><Field style={{ flex: 1 }} label="What it cost you" prefix="₹" value={form.cost} onChangeText={x => up({ cost: dec(x) })} keyboardType="decimal-pad" /></View>
      <View style={{ flexDirection: 'row', gap: 12 }}><Field style={{ flex: 1 }} label={old ? 'Stock now' : 'Opening stock'} value={form.stock} onChangeText={x => up({ stock: dec(x) })} keyboardType="decimal-pad" /><Field style={{ flex: 1 }} label="Warn me at" value={form.low} onChangeText={x => up({ low: dec(x) })} keyboardType="decimal-pad" /></View>
      <View style={{ flexDirection: 'row', gap: 12 }}><Field style={{ flex: 1 }} label="GST %" value={form.gst} onChangeText={x => up({ gst: dec(x) })} keyboardType="decimal-pad" /><Field style={{ flex: 1 }} label="Batch" value={form.batch} onChangeText={batch => up({ batch })} /></View>
      <Field label="Product code" value={form.sku} onChangeText={sku => up({ sku })} autoCapitalize="characters" /><DateField label="Expiry date" value={form.expiry} onChange={expiry => up({ expiry })} /><Field label="How to use" value={form.note} onChangeText={note => up({ note })} multiline /></>}</Sheet>
  </>;
}
function Sales() {
  const { db } = useStore(); const r = useRouter(); const [q, setQ] = useState(''); const [st, setSt] = useState('All'); const [pk, setPk] = useState(startPick('all'));
  const range = pickRange(pk), k = q.trim().toLowerCase(), state = (x: (typeof db.sales)[number]) => payState(saleTotal(x), paidOf(x)), sum = (l: typeof db.sales) => l.reduce((a, x) => a + saleTotal(x), 0);
  const list = db.sales.filter(x => within(x.day, range) && (st === 'All' || state(x) === st) && (!k || `${x.no} ${x.customer} ${x.phone}`.toLowerCase().includes(k))).sort((a, b) => b.at.localeCompare(a.at));
  const pdf = () => sharePdf(listPdf(db, 'Product sales', [rangeText(pk), st !== 'All' && st].filter(Boolean).join(' · '), ['Date', 'Receipt', 'Customer', 'Total', 'Paid'], list.map(x => [fmtDay(x.day), x.no, x.customer, inr(saleTotal(x)), inr(paidOf(x))]), [3, 4], [['Total', inr(sum(list))]]));
  return <><Search value={q} onChange={setQ} placeholder="Receipt number, name or phone" /><Chips options={['All', 'Paid', 'Part paid', 'Unpaid']} value={st} onChange={setSt} /><PeriodPicker all value={pk} onChange={setPk} />
    {list.length > 0 && <View style={s.between}><Txt v="sub">{list.length} sale{list.length === 1 ? '' : 's'}, {inr(sum(list))}</Txt><Btn small kind="line" icon="file-pdf-box" label="Share" onPress={pdf} /></View>}
    {!list.length && <Empty icon="basket-outline" title={db.sales.length ? 'Nothing matches' : 'No sales yet'} body={db.sales.length ? 'Try another filter or a longer period.' : 'Products you sell are listed here.'} />}
    {[...new Set(list.map(x => x.day))].map(d => { const l = list.filter(x => x.day === d); return <Section key={d} title={fmtDay(d)} right={<Txt v="sub" bold>{inr(sum(l))}</Txt>}><Card pad={false}>{l.map((x, i) => <Row key={x.id} last={i === l.length - 1} icon="basket-outline" title={x.customer} sub={`${x.no} · ${inr(saleTotal(x))} · ${fmtTime(x.at)}`} right={<Tag label={state(x)} t={state(x) === 'Paid' ? 'good' : 'warm'} />} onPress={() => r.push(`/sale-receipt/${x.id}`)} />)}</Card></Section>; })}</>;
}
function Report() {
  const { db } = useStore(); const [pk, setPk] = useState(startPick('month')); const x = report(db, pickRange(pk)), low = db.products.filter(lowStock).sort((a, b) => a.stock - b.stock);
  const pdf = () => sharePdf(listPdf(db, 'Product report', rangeText(pk), ['Product', 'Sold', 'Amount'], x.top.map(t => [t.name, t.qty, inr(t.amount)]), [1, 2], [['Sales', String(x.sales.length)], ['Billed', inr(x.saleTotal)], ['Collected', inr(x.saleMoney)], ['Profit after cost', inr(x.profit)], ['Running low or out', low.map(p => `${p.name} (${p.stock})`).join(', ') || 'None']]));
  return <><PeriodPicker value={pk} onChange={setPk} /><Btn small kind="line" icon="file-pdf-box" label="Share report" onPress={pdf} />
    <View style={s.wrap}><Stat label="Sales" value={x.sales.length} /><Stat label="Billed" value={inr(x.saleTotal)} /><Stat label="Collected" value={inr(x.saleMoney)} t="good" /><Stat label="Profit after cost" value={inr(x.profit)} t="brand" /></View>
    <Section title="Selling most">{x.top.length ? <Card>{x.top.map(t => <Line key={t.name} label={`${t.name}, ${t.qty} sold`} value={inr(t.amount)} />)}</Card> : <Txt v="sub">No products sold in this period.</Txt>}</Section>
    <Section title="Running low or out">{low.length ? <Card>{low.map(p => <Line key={p.id} label={p.name} value={p.stock <= 0 ? 'Out of stock' : `${p.stock} ${p.unit}`} />)}</Card> : <Txt v="sub">Every product has enough stock.</Txt>}</Section></>;
}
