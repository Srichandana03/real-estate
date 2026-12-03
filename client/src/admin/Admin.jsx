import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Building2, CalendarCheck, Check, Download, ExternalLink, FileText, Inbox, LayoutDashboard, Loader2, LogOut, Pencil, Plus, Search, Settings, Sprout, Star, Trash2, Upload, Users, X, Layers, ListChecks, Wallet, FileSignature } from 'lucide-react';
import { api, getToken } from '../lib/api';
import { useApp } from '../lib/store';
import { fmtDate, inr } from '../lib/util';
import { Logo } from '../components/Layout';
import { Modal } from '../components/ui';
import { AgreementsPayments, Finance, FollowUps, LeadTasks, VisitAvailability, VisitSlotPicker } from './Phase2';

/* ---------- small helpers ---------- */
const get = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const set = (o, path, val) => { const c = structuredClone(o); const ks = path.split('.'); let a = c; ks.slice(0, -1).forEach((k) => { a[k] = a[k] ?? {}; a = a[k]; }); a[ks.at(-1)] = val; return c; };
const NEARBY_TYPES = ['Road', 'School', 'Hospital', 'Shopping', 'Transport', 'Railway', 'Airport', 'Business hub'];

/* ---------- form schemas: one line per field → [key, label, type, extra] ---------- */
const LOCATION = [['city', 'City', 'text'], ['areaName', 'Area', 'text'], ['district', 'District', 'text'], ['state', 'State', 'text'], ['address', 'Complete address', 'text', { wide: true }], ['lat', 'Latitude', 'number'], ['lng', 'Longitude', 'number']];
const isRent = (v) => v.listingType === 'rent', isLease = (v) => v.listingType === 'lease';
const SCHEMAS = {
  properties: {
    title: 'title', blank: { listingType: 'buy', category: 'Apartment', areaUnit: 'sq ft', status: 'available', approval: 'approved' },
    fields: [
      ['title', 'Property title', 'text', { wide: true, required: true }],
      ['listingType', 'Listing for', 'select', { options: [['buy', 'Sale'], ['rent', 'Rent'], ['lease', 'Lease']] }],
      ['category', 'Category', 'select', { options: ['Apartment', 'House', 'Villa', 'Plot', 'Commercial', 'Land'] }],
      ['subType', 'Configuration / land type', 'text', { hint: 'e.g. 3 BHK, Gated community plot, Agricultural land' }],
      ['status', 'Status', 'select', { options: [['available', 'Available'], ['sold', 'Sold'], ['rented', 'Rented'], ['leased', 'Leased'], ['unavailable', 'Unavailable']] }],
      ['approval', 'Approval', 'select', { options: [['approved', 'Approved (public)'], ['pending', 'Pending'], ['rejected', 'Rejected']] }],
      ['featured', 'Featured on home page', 'bool'], ['verified', 'Documents verified (shows a badge)', 'bool'],
      ['price', 'Price / monthly rent / lease amount (₹)', 'number', { required: true }],
      ['priceUnit', 'Lease price unit', 'text', { when: isLease, hint: 'per acre / year, or per year' }],
      ['area', 'Area', 'number'], ['areaUnit', 'Area unit', 'select', { options: ['sq ft', 'sq yd', 'acres'] }],
      ['builtUpArea', 'Built-up area (sq ft)', 'number'], ['bedrooms', 'Bedrooms', 'number'], ['bathrooms', 'Bathrooms', 'number'], ['parking', 'Parking spaces', 'number'],
      ['furnishing', 'Furnishing', 'select', { options: ['', 'Fully furnished', 'Semi-furnished', 'Unfurnished'] }],
      ['availableFrom', 'Available from', 'text'], ['docStatus', 'Documentation status', 'text'],
      ['projectId', 'Part of project (used by the "Project type" filter)', 'project'],
      ...LOCATION,
      ['description', 'Description', 'textarea', { wide: true }],
      ['i18n.hi.title', 'Title in Hindi (optional)', 'text', { wide: true, hint: 'Shown to visitors who choose हिन्दी. Leave empty to show the English title.' }],
      ['i18n.hi.description', 'Description in Hindi (optional)', 'textarea', { wide: true }],
      ['i18n.te.title', 'Title in Telugu (optional)', 'text', { wide: true, hint: 'Shown to visitors who choose తెలుగు. Leave empty to show the English title.' }],
      ['i18n.te.description', 'Description in Telugu (optional)', 'textarea', { wide: true }],
      ['rent.deposit', 'Security deposit (₹)', 'number', { when: isRent }], ['rent.maintenance', 'Maintenance per month (₹)', 'number', { when: isRent }], ['rent.leaseDuration', 'Lease duration', 'text', { when: isRent }], ['rent.tenantPref', 'Tenant requirements', 'text', { when: isRent }],
      ['lease.period', 'Lease period', 'text', { when: isLease }], ['lease.advance', 'Advance / deposit (₹)', 'number', { when: isLease }], ['lease.intendedUse', 'Intended use', 'text', { when: isLease, wide: true }], ['lease.water', 'Water availability', 'text', { when: isLease }], ['lease.electricity', 'Electricity', 'text', { when: isLease }], ['lease.road', 'Road connectivity', 'text', { when: isLease }], ['lease.soil', 'Soil / land information', 'text', { when: isLease }],
      ['owner.name', 'Owner / developer name', 'text'], ['owner.type', 'Listed by', 'select', { options: ['Owner', 'Developer', 'Agent'] }],
      ['amenities', 'Amenities', 'checks', { wide: true }],
      ['images', 'Images', 'images', { wide: true }],
      ['floorPlan', 'Floor plan image URL', 'text'], ['video', 'Video URL (YouTube or .mp4)', 'text'], ['pano', '360° panorama photo', 'image1', { hint: 'One wide panorama photo. Upload it, or paste an image address.' }],
      ['nearby', 'Nearby places', 'rows', { wide: true, cols: [['type', 'Type', NEARBY_TYPES], ['name', 'Name'], ['distance', 'Distance']] }],
    ],
  },
  plantations: {
    title: 'name', blank: { status: 'open', share: { investorPct: 50, operatorPct: 50, investorLabel: 'Investor / Landowner', operatorLabel: 'Operating Partner / Project Manager' } },
    fields: [
      ['name', 'Plantation / project name', 'text', { wide: true, required: true }],
      ['plantationType', 'Plantation type', 'text'], ['status', 'Project status', 'select', { options: [['open', 'Open'], ['closed', 'Closed to new participants'], ['completed', 'Completed']] }],
      ['totalArea', 'Total land area (acres)', 'number'], ['availableArea', 'Available area (acres)', 'number'], ['plantCount', 'Number of plants / trees', 'number'],
      ['stage', 'Development stage', 'text'], ['duration', 'Project duration', 'text'], ['harvestPeriod', 'Expected harvest period', 'text'],
      ['minInvestment', 'Investment requirement (₹)', 'number'], ['investmentUnit', 'Per', 'text', { hint: 'e.g. per quarter-acre unit' }],
      ['share.investorPct', 'Profit share — investor side (%)', 'number', { hint: 'The operator side is set to the remainder automatically.' }],
      ['share.investorLabel', 'Investor side is called', 'text'], ['share.operatorLabel', 'Operator side is called', 'text'],
      ['financials.totalInvestment', 'Total project investment (₹)', 'number'], ['financials.expenses', 'Eligible expenses to date (₹)', 'number'], ['financials.revenue', 'Revenue to date (₹)', 'number'], ['financials.progress', 'Project progress (%)', 'number'],
      ['parties.landOwner', 'Who owns the land', 'text'], ['parties.funder', 'Who funds the project', 'text'], ['parties.manager', 'Who manages the plantation', 'text'],
      ...LOCATION.filter((f) => f[0] !== 'address'),
      ['description', 'Description', 'textarea', { wide: true }], ['operatingModel', 'Operating model', 'textarea', { wide: true }], ['revenueModel', 'Revenue model', 'textarea', { wide: true }], ['expensesNote', 'Project expenses (summary)', 'text', { wide: true }],
      ['terms.eligibleExpenses', 'Eligible expenses', 'textarea', { wide: true }], ['terms.revenueCalc', 'Revenue calculation', 'textarea', { wide: true }], ['terms.netProfitDef', 'Definition of net profit', 'textarea', { wide: true }], ['terms.lossSharing', 'Loss-sharing mechanism', 'textarea', { wide: true }],
      ['terms.paymentFrequency', 'Payment frequency', 'text'], ['terms.exit', 'Exit conditions', 'textarea', { wide: true }], ['terms.agreement', 'Agreement terms', 'textarea', { wide: true }],
      ['risks', 'Risk factors (one per line)', 'list', { wide: true }],
      ['images', 'Images', 'images', { wide: true }],
    ],
  },
  projects: {
    title: 'name', blank: { category: 'Residential Projects', status: 'Open for booking' },
    fields: [
      ['name', 'Project name', 'text', { wide: true, required: true }],
      ['category', 'Category', 'select', { options: ['Residential Projects', 'Villa Projects', 'Plot Projects', 'Commercial Projects', 'Land Projects', 'Plantation Projects'] }],
      ['status', 'Status', 'text'], ['possession', 'Possession', 'text'], ['rera', 'RERA / approvals', 'text'], ['developer', 'Developer', 'text'],
      ['priceFrom', 'Price from (₹)', 'number'], ['priceTo', 'Price to (₹)', 'number'],
      ...LOCATION,
      ['overview', 'Project overview', 'textarea', { wide: true }], ['investmentInfo', 'Investment information', 'textarea', { wide: true }],
      ['configurations', 'Configurations and pricing', 'rows', { wide: true, cols: [['name', 'Configuration'], ['size', 'Size'], ['price', 'Price (₹)', 'number']] }],
      ['advantages', 'Location advantages (one per line)', 'list', { wide: true }],
      ['amenities', 'Amenities', 'checks', { wide: true }],
      ['gallery', 'Gallery images', 'images', { wide: true }], ['floorPlans', 'Floor plan images', 'images', { wide: true }],
    ],
  },
};

/* ---------- one form field ---------- */
function ProjectSelect({ value, onChange }) {
  const [list, setList] = useState(null);
  useEffect(() => { api('/admin/projects').then((d) => setList(d.items)).catch(() => setList([])); }, []);
  return (
    <select className="field" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Not part of a project</option>
      {(list || []).map((p) => <option key={p.id} value={p.id}>{p.name} — {p.category.replace(' Projects', '')}</option>)}
    </select>
  );
}

function Field({ f, v, onChange, amenities }) {
  const [key, label, type, x = {}] = f;
  const val = get(v, key);
  const up = (nv) => onChange(set(v, key, nv));
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const wrap = (el) => <div className={x.wide ? 'sm:col-span-2' : ''}><label className="label">{label}</label>{el}{x.hint && <p className="mt-1 text-xs text-ink/50">{x.hint}</p>}</div>;
  if (type === 'bool') return <label className="flex cursor-pointer items-center gap-3 self-end rounded-xl bg-paper px-4 py-3 text-sm font-semibold"><input type="checkbox" className="h-4 w-4 accent-forest-700" checked={!!val} onChange={(e) => up(e.target.checked)} />{label}</label>;
  if (type === 'project') return wrap(<ProjectSelect value={val || ''} onChange={up} />);
  if (type === 'select') return wrap(<select className="field" value={val ?? ''} onChange={(e) => up(e.target.value)}>{x.options.map((o) => Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o} value={o}>{o || '—'}</option>)}</select>);
  if (type === 'textarea') return wrap(<textarea className="field min-h-24" value={val ?? ''} onChange={(e) => up(e.target.value)} />);
  if (type === 'list') return wrap(<textarea className="field min-h-28" value={(val || []).join('\n')} onChange={(e) => up(e.target.value.split('\n'))} />);
  if (type === 'checks') return wrap(<div className="flex flex-wrap gap-1.5">{amenities.map((a) => { const on = (val || []).includes(a); return <button type="button" key={a} onClick={() => up(on ? val.filter((y) => y !== a) : [...(val || []), a])} className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${on ? 'border-forest-900 bg-forest-900 text-white' : 'border-forest-900/20'}`}>{a}</button>; })}</div>);
  if (type === 'images') {
    const upload = async (files) => {
      setBusy(true);
      try { const fd = new FormData(); [...files].forEach((file) => fd.append('images', file)); const d = await api('/admin/upload', { method: 'POST', form: fd }); up([...(val || []), ...d.urls]); } catch (e) { toast(e.message, 'warn'); } finally { setBusy(false); }
    };
    return wrap(
      <div className="flex flex-wrap gap-2">
        {(val || []).map((src, i) => <div key={src + i} className="relative h-20 w-28 overflow-hidden rounded-xl bg-paper"><img src={src} alt="" className="h-full w-full object-cover" /><button type="button" aria-label="Remove image" onClick={() => up(val.filter((_, n) => n !== i))} className="absolute right-1 top-1 rounded-full bg-forest-950/80 p-1 text-white"><X size={12} /></button></div>)}
        <label className="grid h-20 w-28 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-forest-900/25 text-xs font-semibold text-forest-700 hover:border-forest-900">{busy ? <Loader2 className="animate-spin" /> : <span className="flex flex-col items-center gap-1"><Upload size={16} />Upload</span>}<input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { upload(e.target.files); e.target.value = ''; }} /></label>
      </div>);
  }
  if (type === 'image1') {
    const upload = async (files) => { setBusy(true); try { const fd = new FormData(); fd.append('images', files[0]); const d = await api('/admin/upload', { method: 'POST', form: fd }); up(d.urls[0]); } catch (e) { toast(e.message, 'warn'); } finally { setBusy(false); } };
    return wrap(<div className="flex items-center gap-2">{val ? <img src={val} alt="" className="h-11 w-20 shrink-0 rounded-lg object-cover" /> : null}<input className="field" placeholder="/uploads/…" value={val ?? ''} onChange={(e) => up(e.target.value)} /><label className="btn-line shrink-0 cursor-pointer !px-4 !py-2.5 text-sm">{busy ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}Upload<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { if (e.target.files[0]) upload(e.target.files); e.target.value = ''; }} /></label></div>);
  }
  if (type === 'rows') {
    const rows = val || [];
    return wrap(
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex gap-2">
            {x.cols.map(([ck, cl, ct]) => Array.isArray(ct)
              ? <select key={ck} aria-label={cl} className="field !py-2" value={r[ck] || ''} onChange={(e) => up(rows.map((y, n) => n === i ? { ...y, [ck]: e.target.value } : y))}>{ct.map((o) => <option key={o}>{o}</option>)}</select>
              : <input key={ck} aria-label={cl} placeholder={cl} type={ct === 'number' ? 'number' : 'text'} className="field !py-2" value={r[ck] ?? ''} onChange={(e) => up(rows.map((y, n) => n === i ? { ...y, [ck]: ct === 'number' ? Number(e.target.value) : e.target.value } : y))} />)}
            <button type="button" aria-label="Remove row" onClick={() => up(rows.filter((_, n) => n !== i))} className="shrink-0 rounded-xl bg-clay/10 px-3 text-clay"><Trash2 size={15} /></button>
          </div>
        ))}
        <button type="button" className="btn-line !py-2 text-sm" onClick={() => up([...rows, Object.fromEntries(x.cols.map(([ck, , ct]) => [ck, Array.isArray(ct) ? ct[0] : ct === 'number' ? 0 : '']))])}><Plus size={15} />Add row</button>
      </div>);
  }
  return wrap(<input className="field" type={type === 'number' ? 'number' : 'text'} step="any" required={x.required} value={val ?? ''} onChange={(e) => up(type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)} />);
}

/* ---------- catalogue manager: properties / plantations / projects ---------- */
function Catalogue({ col, amenities, isAdmin }) {
  const S = SCHEMAS[col];
  const { toast } = useApp();
  const [items, setItems] = useState(null);
  const [edit, setEdit] = useState(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api(`/admin/${col}`).then((d) => setItems(d.items)).catch((e) => toast(e.message, 'warn')), [col, toast]);
  useEffect(() => { setItems(null); load(); }, [load]);

  const patch = async (id, body, msg) => { try { await api(`/admin/${col}/${id}`, { method: 'PUT', body }); toast(msg || 'Saved'); load(); } catch (e) { toast(e.message, 'warn'); } };
  const remove = async (it) => { if (!window.confirm(`Delete “${it[S.title]}”? This cannot be undone.`)) return; try { await api(`/admin/${col}/${it.id}`, { method: 'DELETE' }); toast('Deleted'); load(); } catch (e) { toast(e.message, 'warn'); } };
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const body = structuredClone(edit); let b2 = body; S.fields.forEach(([k, , t]) => { if (t === 'number') { const n = Number(get(b2, k)); if (get(b2, k) !== undefined) b2 = set(b2, k, Number.isFinite(n) ? n : 0); } }); Object.assign(body, b2); if (Array.isArray(body.risks)) body.risks = body.risks.filter(Boolean); if (Array.isArray(body.advantages)) body.advantages = body.advantages.filter(Boolean);
      if (edit.id) await api(`/admin/${col}/${edit.id}`, { method: 'PUT', body }); else await api(`/admin/${col}`, { method: 'POST', body });
      toast('Saved'); setEdit(null); load();
    } catch (err) { toast(err.message, 'warn'); } finally { setBusy(false); }
  };
  const list = (items || []).filter((it) => !q || `${it[S.title]} ${it.id} ${it.city}`.toLowerCase().includes(q.toLowerCase()));
  const publicPath = { properties: 'property', plantations: 'plantation', projects: 'projects' }[col];

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/40" /><input className="field !w-72 !py-2.5 !pl-10" placeholder="Search by title, ID or city" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <button className="btn-gold" onClick={() => setEdit(structuredClone(S.blank))}><Plus size={17} />Add {col === 'properties' ? 'property' : col === 'plantations' ? 'plantation project' : 'project'}</button>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-white shadow-soft">
        <table className="w-full min-w-[52rem] text-left text-sm">
          <thead className="bg-forest-900 text-white"><tr>{['', 'Title', col === 'plantations' ? 'Share' : 'Price', col === 'properties' ? 'Status' : 'Status', col === 'properties' ? 'Approval' : 'City', ''].map((h, i) => <th key={i} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
          <tbody>
            {!items && <tr><td colSpan={6} className="p-8 text-center text-ink/50">Loading…</td></tr>}
            {items && list.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-ink/50">Nothing here yet. Use the Add button to create the first one.</td></tr>}
            {list.map((it) => (
              <tr key={it.id} className="border-t border-forest-900/10 align-middle hover:bg-paper/60">
                <td className="p-3"><img src={(it.images || it.gallery || [])[0]} alt="" className="h-12 w-16 rounded-lg bg-paper object-cover" /></td>
                <td className="p-3"><div className="font-semibold">{it[S.title]}</div><div className="text-xs text-ink/50">{it.id} · {it.listingType ? { buy: 'Sale', rent: 'Rent', lease: 'Lease' }[it.listingType] + ' · ' : ''}{it.areaName}, {it.city}</div>{it.verificationRequested && !it.verified && <button className="chip mt-1 bg-marigold-soft" onClick={() => patch(it.id, { verified: true, verificationRequested: false }, 'Marked as verified')}>Verification requested — mark verified</button>}</td>
                <td className="p-3 font-semibold tabular-nums">{col === 'plantations' ? `${it.share.investorPct}:${it.share.operatorPct}` : inr(it.price ?? it.priceFrom)}</td>
                <td className="p-3">{col === 'properties' ? (
                  <select aria-label="Status" className="field !w-auto !py-1.5 !text-sm" value={it.status} onChange={(e) => patch(it.id, { status: e.target.value }, `Marked ${e.target.value}`)}><option value="available">Available</option><option value="sold">Sold</option><option value="rented">Rented</option><option value="leased">Leased</option><option value="unavailable">Unavailable</option></select>
                ) : <span className="chip bg-paper">{it.status}</span>}</td>
                <td className="p-3">{col === 'properties' ? (
                  it.approval === 'approved' ? <span className="chip bg-forest-700 text-white">Approved</span> : <span className="flex gap-1"><button className="chip bg-forest-700 text-white" onClick={() => patch(it.id, { approval: 'approved' }, 'Approved')}>Approve</button>{it.approval !== 'rejected' ? <button className="chip bg-clay text-white" onClick={() => patch(it.id, { approval: 'rejected' }, 'Rejected')}>Reject</button> : <span className="chip bg-clay/15 text-clay">Rejected</span>}</span>
                ) : it.city}</td>
                <td className="p-3"><div className="flex justify-end gap-1">
                  {col === 'properties' ? <button title={it.featured ? 'Remove from featured' : 'Feature'} aria-label="Toggle featured" onClick={() => patch(it.id, { featured: !it.featured }, it.featured ? 'Removed from featured' : 'Featured')} className="rounded-lg p-2 hover:bg-paper"><Star size={16} className={it.featured ? 'fill-marigold text-marigold' : 'text-ink/40'} /></button> : null}
                  <a href={`/${publicPath}/${it.slug}`} target="_blank" rel="noreferrer" title="View on site" className="rounded-lg p-2 hover:bg-paper"><ExternalLink size={16} /></a>
                  <button title="Edit" aria-label="Edit" onClick={() => setEdit(structuredClone(it))} className="rounded-lg p-2 hover:bg-paper"><Pencil size={16} /></button>
                  {isAdmin && <button title="Delete" aria-label="Delete" onClick={() => remove(it)} className="rounded-lg p-2 text-clay hover:bg-clay/10"><Trash2 size={16} /></button>}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? `Edit ${edit.id}` : 'Add new'} wide>
        {edit && (
          <form onSubmit={save}>
            <div className="grid gap-4 sm:grid-cols-2">{S.fields.filter((f) => !f[3]?.when || f[3].when(edit)).map((f) => <Field key={f[0]} f={f} v={edit} onChange={setEdit} amenities={amenities} />)}</div>
            <div className="sticky bottom-0 -mx-6 -mb-6 mt-6 flex justify-end gap-2 border-t border-forest-900/10 bg-paper px-6 py-4 sm:-mx-8 sm:-mb-8 sm:px-8"><button type="button" className="btn-line" onClick={() => setEdit(null)}>Cancel</button><button className="btn-gold" disabled={busy}>{busy && <Loader2 size={17} className="animate-spin" />}Save</button></div>
          </form>
        )}
      </Modal>
    </div>
  );
}

/* ---------- dashboard ---------- */
const Bars = ({ title, data, order }) => {
  const keys = (order || Object.keys(data)).filter((k) => data[k]);
  const max = Math.max(1, ...keys.map((k) => data[k]));
  return (
    <div className="rounded-2xl bg-white p-6 shadow-soft"><h3 className="font-display text-lg font-bold">{title}</h3>
      <div className="mt-4 space-y-2.5">{keys.length === 0 && <p className="text-sm text-ink/50">No data yet.</p>}{keys.map((k, i) => <div key={k} className="grid grid-cols-[9rem_1fr_2rem] items-center gap-3 text-sm"><span className="truncate text-ink/70">{k}</span><span className="h-2.5 overflow-hidden rounded-full bg-paper"><motion.span className="block h-full rounded-full bg-forest-700" initial={{ width: 0 }} animate={{ width: `${(data[k] / max) * 100}%` }} transition={{ duration: 0.8, delay: i * 0.05 }} /></span><b className="text-right tabular-nums">{data[k]}</b></div>)}</div>
    </div>
  );
};
function Dashboard({ go }) {
  const [d, setD] = useState(null);
  const [pl, setPl] = useState([]);
  useEffect(() => { api('/admin/stats').then(setD).catch(() => {}); api('/admin/plantations').then((x) => setPl(x.items)).catch(() => {}); }, []);
  if (!d) return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-28" />)}</div>;
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Object.entries(d.stats).map(([k, v], i) => (
          <motion.div key={k} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} className={`rounded-2xl p-5 shadow-soft ${k === 'New leads' || k === 'Pending approvals' ? 'bg-marigold text-forest-950' : 'bg-white'}`}><div className="font-display text-4xl font-extrabold tabular-nums">{v}</div><div className="mt-1 text-sm opacity-70">{k}</div></motion.div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2"><Bars title="Leads by status" data={d.byStatus} order={d.meta.LEAD_STATUS} /><Bars title="Leads by source" data={d.bySource} order={d.meta.LEAD_SOURCES} /></div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl bg-white p-6 shadow-soft"><div className="flex items-center justify-between"><h3 className="font-display text-lg font-bold">Latest leads</h3><button className="text-sm font-semibold text-forest-700 underline" onClick={() => go('leads')}>View all</button></div>
          <ul className="mt-3 divide-y divide-forest-900/10">{d.recent.map((l) => <li key={l.id} className="flex items-center justify-between gap-3 py-2.5 text-sm"><div className="min-w-0"><b>{l.name}</b> <span className="text-ink/50">· {l.type}</span><div className="truncate text-ink/55">{l.itemTitle || 'General enquiry'}</div></div><span className="chip shrink-0 bg-paper">{l.status}</span></li>)}</ul></div>
        <div className="rounded-2xl bg-white p-6 shadow-soft"><h3 className="font-display text-lg font-bold">Plantation report</h3>
          <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-ink/50"><tr><th className="py-2 font-medium">Project</th><th className="font-medium">Ratio</th><th className="text-right font-medium">Revenue</th><th className="text-right font-medium">Expenses</th><th className="text-right font-medium">Net</th></tr></thead>
            <tbody className="tabular-nums">{pl.map((p) => { const n = (p.financials?.revenue || 0) - (p.financials?.expenses || 0); return <tr key={p.id} className="border-t border-forest-900/10"><td className="py-2.5 pr-2 font-semibold">{p.name}</td><td>{p.share.investorPct}:{p.share.operatorPct}</td><td className="text-right">{inr(p.financials?.revenue)}</td><td className="text-right">{inr(p.financials?.expenses)}</td><td className={`text-right font-bold ${n < 0 ? 'text-clay' : 'text-forest-700'}`}>{n < 0 ? '−' : ''}{inr(Math.abs(n))}</td></tr>; })}</tbody></table></div></div>
      </div>
    </div>
  );
}

/* ---------- leads ---------- */
function Leads({ meta, isAdmin }) {
  const { toast } = useApp();
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(null);
  const [f, setF] = useState({ q: '', status: '', type: '' });
  const [note, setNote] = useState('');
  const load = useCallback(() => api('/admin/leads').then((d) => setItems(d.items)).catch((e) => toast(e.message, 'warn')), [toast]);
  useEffect(() => { load(); }, [load]);
  const patch = async (id, body) => { try { const d = await api(`/admin/leads/${id}`, { method: 'PUT', body }); setItems((xs) => xs.map((x) => x.id === id ? d.item : x)); toast('Lead updated'); } catch (e) { toast(e.message, 'warn'); } };
  const exportCsv = async () => { const r = await fetch('/api/admin/leads.csv', { headers: { Authorization: `Bearer ${getToken()}` } }); const u = URL.createObjectURL(await r.blob()); Object.assign(document.createElement('a'), { href: u, download: 'leads.csv' }).click(); URL.revokeObjectURL(u); };
  const list = (items || []).filter((l) => (!f.status || l.status === f.status) && (!f.type || l.type === f.type) && (!f.q || `${l.name} ${l.phone} ${l.email} ${l.itemTitle} ${l.id}`.toLowerCase().includes(f.q.toLowerCase())));
  const cur = items?.find((l) => l.id === open);
  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-2">
        <input className="field !w-64 !py-2.5" placeholder="Search name, phone, listing" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <select aria-label="Filter by status" className="field !w-auto !py-2.5" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">All statuses</option>{meta.LEAD_STATUS.map((s) => <option key={s}>{s}</option>)}</select>
        <select aria-label="Filter by type" className="field !w-auto !py-2.5" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="">All types</option>{['enquiry', 'rental', 'lease', 'investment', 'brochure', 'floorplan', 'contact'].map((s) => <option key={s}>{s}</option>)}</select>
        <button className="btn-line ml-auto !py-2.5 text-sm" onClick={exportCsv}><Download size={16} />Export CSV</button>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-white shadow-soft">
        <table className="w-full min-w-[56rem] text-left text-sm">
          <thead className="bg-forest-900 text-white"><tr>{['Received', 'Contact', 'About', 'Type', 'Source', 'Status', 'Assigned to'].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
          <tbody>
            {!items && <tr><td colSpan={7} className="p-8 text-center text-ink/50">Loading…</td></tr>}
            {items && list.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-ink/50">No leads match. New enquiries from the website appear here.</td></tr>}
            {list.map((l) => (
              <tr key={l.id} className="cursor-pointer border-t border-forest-900/10 hover:bg-paper/60" onClick={() => { setOpen(l.id); setNote(''); }}>
                <td className="whitespace-nowrap p-3 text-ink/60">{fmtDate(l.createdAt)}<div className="text-xs">{l.id}</div></td>
                <td className="p-3"><b>{l.name}</b><div className="text-ink/60">{l.phone}</div></td>
                <td className="max-w-[16rem] truncate p-3">{l.itemTitle || '—'}</td>
                <td className="p-3"><span className="chip bg-paper">{l.type}</span></td>
                <td className="p-3 text-ink/70">{l.source}</td>
                <td className="p-3" onClick={(e) => e.stopPropagation()}><select aria-label="Lead status" className={`field !w-auto !py-1.5 !text-sm ${l.status === 'New' ? '!border-marigold !bg-marigold-soft' : ''}`} value={l.status} onChange={(e) => patch(l.id, { status: e.target.value })}>{meta.LEAD_STATUS.map((s) => <option key={s}>{s}</option>)}</select></td>
                <td className="p-3" onClick={(e) => e.stopPropagation()}><select aria-label="Assign to" className="field !w-auto !py-1.5 !text-sm" value={l.assignedTo} onChange={(e) => patch(l.id, { assignedTo: e.target.value })}><option value="">Unassigned</option>{meta.salesTeam.map((s) => <option key={s}>{s}</option>)}</select></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal open={!!cur} onClose={() => setOpen(null)} title={cur ? `${cur.name} — ${cur.id}` : ''}>
        {cur && (
          <div className="space-y-4 text-sm">
            <dl className="grid grid-cols-2 gap-3">{[['Mobile', <a key="p" className="underline" href={`tel:${cur.phone}`}>{cur.phone}</a>], ['Email', cur.email || '—'], ['Type', cur.type], ['Received', fmtDate(cur.createdAt)], ['About', cur.itemTitle || '—'], ['Consent given', cur.consent ? 'Yes' : 'No'], ...Object.entries(cur.extra || {}).filter(([, v]) => v)].map(([k, v]) => <div key={k} className="rounded-xl bg-white p-3"><dt className="text-xs text-ink/50">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
            {cur.message && <div className="rounded-xl bg-white p-3"><div className="text-xs text-ink/50">Message</div>{cur.message}</div>}
            <div><label className="label">Lead source</label><select className="field" value={cur.source} onChange={(e) => patch(cur.id, { source: e.target.value })}>{meta.LEAD_SOURCES.map((s) => <option key={s}>{s}</option>)}</select></div>
            <div><span className="label">Follow-up notes</span><ul className="space-y-2">{cur.notes.map((n, i) => <li key={i} className="rounded-xl bg-white p-3">{n.text}<div className="mt-1 text-xs text-ink/50">{n.by} · {fmtDate(n.at)}</div></li>)}</ul>
              <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (note.trim()) { patch(cur.id, { note }); setNote(''); } }}><input className="field" placeholder="Add a note" value={note} onChange={(e) => setNote(e.target.value)} /><button className="btn-dark shrink-0">Add note</button></form></div>
            <LeadTasks lead={cur} />
            {isAdmin && <button className="text-sm font-semibold text-clay underline" onClick={async () => { if (window.confirm('Delete this lead permanently?')) { await api(`/admin/leads/${cur.id}`, { method: 'DELETE' }); setOpen(null); load(); } }}>Delete lead</button>}
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ---------- site visits ---------- */
function Visits({ meta }) {
  const { toast } = useApp();
  const [items, setItems] = useState(null);
  useEffect(() => { api('/admin/visits').then((d) => setItems(d.items)).catch((e) => toast(e.message, 'warn')); }, [toast]);
  const patch = async (id, body, msg) => { try { const d = await api(`/admin/visits/${id}`, { method: 'PUT', body }); setItems((xs) => xs.map((x) => x.id === id ? d.item : x)); toast(msg || 'Visit updated'); } catch (e) { toast(e.message, 'warn'); } };
  if (!items) return <div className="skeleton h-40" />;
  if (!items.length) return <p className="rounded-2xl bg-white p-10 text-center text-ink/50 shadow-soft">No site visits requested yet.</p>;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {items.map((v) => (
        <div key={v.id} className="rounded-2xl bg-white p-5 shadow-soft">
          <div className="flex items-start justify-between gap-3"><div><div className="font-display text-lg font-bold">{v.name}</div><a href={`tel:${v.phone}`} className="text-sm text-ink/60 underline">{v.phone}</a></div><span className={`chip ${v.status === 'Approved' || v.status === 'Completed' ? 'bg-forest-700 text-white' : ['Rejected', 'Cancelled'].includes(v.status) ? 'bg-clay text-white' : 'bg-marigold-soft'}`}>{v.status}</span></div>
          <p className="mt-2 text-sm"><span className="text-ink/50">Visiting </span><b>{v.itemTitle || 'General visit'}</b> <span className="text-ink/50">· {v.visitors} visitor{v.visitors > 1 ? 's' : ''}</span></p>
          {v.message && <p className="mt-1 text-sm text-ink/60">“{v.message}”</p>}
          <p className="mt-2 text-sm"><b>{v.date}</b> at <b>{v.time}</b>{v.cancelledBy ? <span className="text-ink/50"> · cancelled by {v.cancelledBy}</span> : null}</p>
          {['Requested', 'Approved', 'Rescheduled'].includes(v.status) && <VisitSlotPicker visit={v} onPick={(date, time) => patch(v.id, { date, time, status: 'Rescheduled' }, `Rescheduled to ${date} ${time}`)} />}
          <label className="mt-2 block text-xs text-ink/50">Salesperson<select className="field !px-2 !py-2 !text-sm" value={v.assignedTo} onChange={(e) => patch(v.id, { assignedTo: e.target.value }, 'Assigned')}><option value="">Unassigned</option>{meta.salesTeam.map((s) => <option key={s}>{s}</option>)}</select></label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-dark !py-2 text-sm" onClick={() => patch(v.id, { status: 'Approved' }, 'Visit approved')}><Check size={15} />Approve</button>
            <button className="btn-line !py-2 text-sm" onClick={() => patch(v.id, { status: 'Completed' }, 'Marked completed')}>Mark completed</button>
            <button className="btn !py-2 text-sm text-clay hover:bg-clay/10" onClick={() => patch(v.id, { status: 'Rejected' }, 'Visit rejected')}>Reject</button>
            {['Requested', 'Approved', 'Rescheduled'].includes(v.status) && <button className="btn !py-2 text-sm text-clay hover:bg-clay/10" onClick={() => window.confirm('Cancel this visit? The customer is told and the slot is freed.') && patch(v.id, { status: 'Cancelled' }, 'Visit cancelled')}>Cancel visit</button>}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- owner submissions ---------- */
function Submissions() {
  const { toast } = useApp();
  const [items, setItems] = useState(null);
  const load = useCallback(() => api('/admin/submissions').then((d) => setItems(d.items)).catch((e) => toast(e.message, 'warn')), [toast]);
  useEffect(() => { load(); }, [load]);
  const act = async (id, action) => { try { const d = await api(`/admin/submissions/${id}`, { method: 'PUT', body: { action } }); toast(action === 'approve' ? (d.already ? `Already published as ${d.listing.id}` : `Approved and published as ${d.listing.id}`) : 'Rejected'); load(); } catch (e) { toast(e.message, 'warn'); } };
  const detailRows = (s) => {
    const d = s.details || {}, r = d.rent || {}, l = d.lease || {};
    return [['Locality', s.areaName], ['District', s.district], ['State', s.state], ['Map pin', s.lat ? `${s.lat}, ${s.lng}` : ''], ['Built-up area', d.builtUpArea ? `${d.builtUpArea} sq ft` : ''], ['Bedrooms', d.bedrooms], ['Bathrooms', d.bathrooms], ['Parking', d.parking], ['Furnishing', d.furnishing], ['Available from', d.availableFrom],
      ['Deposit', r.deposit ? inr(r.deposit) : ''], ['Maintenance', r.maintenance ? `${inr(r.maintenance)} / month` : ''], ['Lease duration', r.leaseDuration], ['Tenant requirements', r.tenantPref],
      ['Lease period', l.period], ['Advance', l.advance ? inr(l.advance) : ''], ['Intended use', l.intendedUse], ['Water', l.water], ['Electricity', l.electricity], ['Road', l.road], ['Soil', l.soil]].filter(([, v]) => v);
  };
  // private documents need the sign-in token, so they are fetched and opened as a temporary link
  const openDoc = async (file) => { const r = await fetch(`/api/admin/documents/${file}`, { headers: { Authorization: `Bearer ${getToken()}` } }); if (!r.ok) return toast('Could not open the document', 'warn'); window.open(URL.createObjectURL(await r.blob()), '_blank'); };
  if (!items) return <div className="skeleton h-40" />;
  if (!items.length) return <p className="rounded-2xl bg-white p-10 text-center text-ink/50 shadow-soft">No owner submissions yet. Properties sent through “List your property” wait here for approval.</p>;
  return (
    <div className="space-y-4">
      {items.map((s) => (
        <div key={s.id} className="rounded-2xl bg-white p-5 shadow-soft">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><div className="font-display text-xl font-bold">{s.title}</div><div className="text-sm text-ink/60">{s.id} · {{ buy: 'For sale', rent: 'For rent', lease: 'For lease' }[s.listingType]} · {s.category} · {s.area} {s.areaUnit} · expected {inr(s.expectedPrice)}</div><div className="mt-1 text-sm">{s.location}{s.city ? `, ${s.city}` : ''}</div></div>
            <span className={`chip ${s.status === 'approved' ? 'bg-forest-700 text-white' : s.status === 'rejected' ? 'bg-clay text-white' : 'bg-marigold-soft'}`}>{s.status}</span>
          </div>
          <p className="mt-3 text-sm text-ink/75">{s.description}</p>
          {detailRows(s).length > 0 && <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">{detailRows(s).map(([k, v]) => <div key={k} className="flex gap-2"><dt className="text-ink/50">{k}:</dt><dd className="font-medium">{v}</dd></div>)}</dl>}
          <p className="mt-2 text-sm"><b>{s.name}</b> · <a className="underline" href={`tel:${s.phone}`}>{s.phone}</a> {s.email && `· ${s.email}`}{s.ownership && <span className="text-ink/60"> · Ownership: {s.ownership}</span>}</p>
          <div className="mt-3 flex flex-wrap gap-2">{s.images.map((src) => <a key={src} href={src} target="_blank" rel="noreferrer"><img src={src} alt="" className="h-20 w-28 rounded-xl object-cover" /></a>)}{s.documents.map((d) => <button key={d.file} onClick={() => openDoc(d.file)} className="flex h-20 w-40 flex-col items-center justify-center gap-1 rounded-xl bg-paper px-2 text-xs font-semibold hover:bg-paper-dark"><FileText size={18} /><span className="w-full truncate text-center">{d.name}</span></button>)}</div>
          {s.listingSlug && <a href={`/property/${s.listingSlug}`} target="_blank" rel="noreferrer" className="mt-4 inline-flex text-sm font-semibold text-forest-700 underline">View published listing {s.listingId}</a>}
          {s.status === 'pending' && <div className="mt-4 flex gap-2"><button className="btn-dark !py-2 text-sm" onClick={() => act(s.id, 'approve')}><Check size={15} />Approve and publish</button><button className="btn !py-2 text-sm text-clay hover:bg-clay/10" onClick={() => act(s.id, 'reject')}>Reject</button></div>}
        </div>
      ))}
    </div>
  );
}

/* ---------- settings ---------- */
function SettingsTab({ onSaved }) {
  const { config, toast } = useApp();
  const [s, setS] = useState(null);
  const [am, setAm] = useState('');
  const [team, setTeam] = useState('');
  useEffect(() => { if (config) { setS(config.settings); setAm(config.amenities.join('\n')); setTeam((config.settings.salesTeam || []).join('\n')); } }, [config]);
  if (!s) return null;
  const save = async (e) => { e.preventDefault(); try { await api('/admin/settings', { method: 'PUT', body: { settings: { ...s, salesTeam: team.split('\n') }, amenities: am.split('\n') } }); toast('Settings saved. Reload the site to see them.'); onSaved?.(); } catch (err) { toast(err.message, 'warn'); } };
  return (
    <form onSubmit={save} className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-2xl bg-white p-6 shadow-soft"><h3 className="font-display text-lg font-bold">Business details</h3>
        <div className="mt-4 grid gap-4">{[['siteName', 'Business name'], ['tagline', 'Tagline'], ['phone', 'Phone (shown on the site)'], ['whatsapp', 'WhatsApp number with country code, digits only'], ['email', 'Email'], ['address', 'Office address'], ['hours', 'Working hours']].map(([k, l]) => <div key={k}><label className="label">{l}</label><input className="field" value={s[k] || ''} onChange={(e) => setS({ ...s, [k]: e.target.value })} /></div>)}</div></div>
      <div className="space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-soft"><h3 className="font-display text-lg font-bold">Amenities</h3><p className="text-sm text-ink/55">One per line. These appear in filters and in the property form.</p><textarea className="field mt-3 min-h-56" value={am} onChange={(e) => setAm(e.target.value)} /></div>
        <div className="rounded-2xl bg-white p-6 shadow-soft"><h3 className="font-display text-lg font-bold">Sales team</h3><p className="text-sm text-ink/55">One per line. Used when assigning leads and site visits.</p><textarea className="field mt-3 min-h-28" value={team} onChange={(e) => setTeam(e.target.value)} /></div>
        <button className="btn-gold">Save settings</button>
      </div>
      <VisitAvailability />
      <div className="rounded-2xl bg-white p-6 shadow-soft lg:col-span-2" data-testid="legal-translations">
        <h3 className="font-display text-lg font-bold">Legal page translations</h3>
        <p className="text-sm text-ink/55">Paste lawyer-approved Hindi and Telugu text for each legal page. Plain text: start a line with "## " for a heading; leave a blank line between paragraphs. Empty = visitors see the English page with a notice. Save with "Save settings".</p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {[['hi', 'Hindi'], ['te', 'Telugu']].map(([lang, name]) => ['privacy', 'terms', 'disclaimer'].map((page) => (
            <label key={lang + page} className="text-sm font-semibold">{name} — {{ privacy: 'Privacy policy', terms: 'Terms and conditions', disclaimer: 'Disclaimer' }[page]}
              <textarea aria-label={`Legal ${lang} ${page}`} className="field mt-1 min-h-28 font-normal" value={s.legalI18n?.[lang]?.[page] || ''} onChange={(e) => setS({ ...s, legalI18n: { ...(s.legalI18n || {}), [lang]: { ...(s.legalI18n?.[lang] || {}), [page]: e.target.value } } })} />
            </label>
          )))}
        </div>
      </div>
    </form>
  );
}

/* ---------- shell ---------- */
const TABS = [['dashboard', 'Dashboard', LayoutDashboard], ['properties', 'Properties', Building2], ['plantations', 'Plantations', Sprout], ['projects', 'Projects', Layers], ['leads', 'Leads', Users], ['followups', 'Follow-ups', ListChecks], ['visits', 'Site visits', CalendarCheck], ['submissions', 'Owner submissions', Inbox], ['finance', 'Plantation finance', Wallet], ['agreements', 'Agreements & payments', FileSignature], ['settings', 'Settings', Settings]];

function Login() {
  const { login } = useApp();
  const [v, setV] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { const d = await api('/auth/login', { method: 'POST', body: v }); if (!['admin', 'sales'].includes(d.user.role)) throw new Error('This account does not have admin access.'); login(d.token, d.user); } catch (x) { setErr(x.message); } finally { setBusy(false); } };
  return (
    <div className="grid min-h-screen place-items-center bg-forest-950 px-4">
      <motion.form onSubmit={submit} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm rounded-3xl bg-paper p-8">
        <Logo light={false} /><h1 className="mt-6 text-2xl font-extrabold text-forest-950">Admin sign in</h1><p className="text-sm text-ink/55">Restricted to staff.</p>
        <div className="mt-5 grid gap-4"><div><label className="label">Email</label><input className="field" type="email" required autoComplete="username" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></div><div><label className="label">Password</label><input className="field" type="password" required autoComplete="current-password" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} /></div>
          {err && <p role="alert" className="rounded-xl bg-clay/10 px-4 py-2.5 text-sm font-medium text-clay">{err}</p>}<button className="btn-gold" disabled={busy}>{busy && <Loader2 size={17} className="animate-spin" />}Sign in</button><Link to="/" className="text-center text-sm text-ink/55 underline">Back to website</Link></div>
      </motion.form>
    </div>
  );
}

// Signs out of the admin panel: the token is invalidated on the server (best effort), the browser's
// copy is cleared, and the address is replaced with the plain /admin sign-in page.
function useAdminSignOut() {
  const { logout } = useApp();
  const navigate = useNavigate();
  return useCallback(async () => {
    try { await api('/auth/logout', { method: 'POST' }); } catch { /* already signed out or offline: still clear locally */ }
    logout();
    navigate('/admin', { replace: true });
  }, [logout, navigate]);
}

// Shown when an account still uses a password that was published as a default (or an admin
// required a change). Nothing else in the panel works until a new password is saved.
function ChangePassword() {
  const { user, login } = useApp();
  const logout = useAdminSignOut();
  const [v, setV] = useState({ current: '', password: '', again: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (v.password !== v.again) return setErr('The two new passwords do not match.');
    setBusy(true);
    try { const d = await api('/auth/password', { method: 'POST', body: { current: v.current, password: v.password } }); login(d.token, d.user); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  const field = (k, label, ac) => <div><label className="label" htmlFor={`cp-${k}`}>{label}</label><input id={`cp-${k}`} className="field" type="password" required autoComplete={ac} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></div>;
  return (
    <div className="grid min-h-screen place-items-center bg-forest-950 px-4">
      <motion.form onSubmit={submit} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm rounded-3xl bg-paper p-8">
        <Logo light={false} /><h1 className="mt-6 text-2xl font-extrabold text-forest-950">Choose a new password</h1>
        <p className="mt-1 text-sm text-ink/60">{user.email} is using a password that was published as a default. Set your own password to continue. Other sessions will be signed out.</p>
        <div className="mt-5 grid gap-4">
          {field('current', 'Current password', 'current-password')}
          {field('password', 'New password (at least 10 characters)', 'new-password')}
          {field('again', 'New password again', 'new-password')}
          {err && <p role="alert" className="rounded-xl bg-clay/10 px-4 py-2.5 text-sm font-medium text-clay">{err}</p>}
          <button className="btn-gold" disabled={busy}>{busy && <Loader2 size={17} className="animate-spin" />}Save and continue</button>
          <button type="button" onClick={logout} className="text-center text-sm text-ink/55 underline">Sign out</button>
        </div>
      </motion.form>
    </div>
  );
}

export default function Admin() {
  const { user, authReady, config } = useApp();
  const logout = useAdminSignOut();
  const [sp, setSp] = useSearchParams();
  const tab = TABS.some((t) => t[0] === sp.get('tab')) ? sp.get('tab') : 'dashboard';
  const go = (t) => setSp({ tab: t });
  const [meta, setMeta] = useState(null);
  const [notes, setNotes] = useState({ items: [], unread: 0 });
  const [bell, setBell] = useState(false);
  const staff = user && ['admin', 'sales'].includes(user.role) && !user.mustChangePassword;
  useEffect(() => { document.title = 'Admin panel'; }, []);
  useEffect(() => {
    if (!staff) return;
    api('/admin/stats').then((d) => setMeta(d.meta)).catch(() => {});
    const poll = () => api('/admin/notifications').then(setNotes).catch(() => {});
    poll(); const t = setInterval(poll, 20000); return () => clearInterval(t);
  }, [staff]);
  const amenities = useMemo(() => config?.amenities || [], [config]);

  if (!authReady) return <div className="min-h-screen bg-forest-950" />;
  if (user && ['admin', 'sales'].includes(user.role) && user.mustChangePassword) return <ChangePassword />;
  if (!staff) return <Login />;
  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="bg-forest-950 p-4 text-white lg:sticky lg:top-0 lg:h-screen lg:p-5">
        <div className="flex items-center justify-between"><Logo /><button onClick={logout} className="rounded-full bg-white/10 p-2 lg:hidden" aria-label="Sign out"><LogOut size={16} /></button></div>
        <nav className="no-scrollbar mt-5 flex gap-1 overflow-x-auto lg:flex-col" aria-label="Admin sections">
          {TABS.filter((t) => t[0] !== 'settings' || user.role === 'admin').map(([k, l, I]) => <button key={k} onClick={() => go(k)} className={`relative flex shrink-0 items-center gap-3 rounded-xl px-4 py-2.5 text-left text-sm font-semibold transition ${tab === k ? 'text-forest-950' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}>{tab === k && <motion.span layoutId="admin-tab" className="absolute inset-0 rounded-xl bg-marigold" />}<I size={17} className="relative" /><span className="relative">{l}</span></button>)}
        </nav>
        <div className="mt-6 hidden border-t border-white/10 pt-4 text-sm lg:block"><div className="font-semibold">{user.name}</div><div className="text-white/50">{user.role}</div><div className="mt-3 flex gap-2"><Link to="/" className="rounded-full bg-white/10 px-3 py-1.5 text-xs hover:bg-white/20">View site</Link><button onClick={logout} className="rounded-full bg-white/10 px-3 py-1.5 text-xs hover:bg-white/20">Sign out</button></div></div>
      </aside>
      <main className="min-w-0 p-4 sm:p-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <h1 className="text-3xl font-extrabold text-forest-950">{TABS.find((t) => t[0] === tab)[1]}</h1>
          <div className="flex items-center gap-2">
          <button type="button" onClick={logout} className="flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-forest-950 shadow-soft hover:bg-forest-900 hover:text-white" data-testid="admin-sign-out"><LogOut size={16} />Sign out</button>
          <div className="relative">
            <button onClick={() => { setBell(!bell); if (!bell && notes.unread) api('/admin/notifications/read', { method: 'POST' }).then(() => setNotes((n) => ({ ...n, unread: 0 }))); }} className="relative rounded-full bg-white p-3 shadow-soft" aria-label={`Notifications, ${notes.unread} unread`}><Bell size={19} />{notes.unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-clay px-1 text-[11px] font-bold text-white">{notes.unread}</span>}</button>
            <AnimatePresence>{bell && <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute right-0 z-30 mt-2 max-h-96 w-80 overflow-y-auto rounded-2xl bg-white p-2 shadow-lift">{notes.items.length === 0 ? <p className="p-4 text-sm text-ink/50">No notifications yet.</p> : notes.items.map((n) => <button key={n.id} onClick={() => { setBell(false); const t = new URLSearchParams(n.link.split('?')[1]).get('tab'); if (t) go(t); }} className="block w-full rounded-xl px-3 py-2.5 text-left text-sm hover:bg-paper"><div className={n.read ? '' : 'font-semibold'}>{n.text}</div><div className="text-xs text-ink/45">{new Date(n.createdAt).toLocaleString('en-IN')}</div></button>)}</motion.div>}</AnimatePresence>
          </div>
          </div>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            {tab === 'dashboard' && <Dashboard go={go} />}
            {['properties', 'plantations', 'projects'].includes(tab) && <Catalogue key={tab} col={tab} amenities={amenities} isAdmin={user.role === 'admin'} />}
            {tab === 'leads' && meta && <Leads meta={meta} isAdmin={user.role === 'admin'} />}
            {tab === 'visits' && meta && <Visits meta={meta} />}
            {tab === 'submissions' && <Submissions />}
            {tab === 'followups' && <FollowUps />}
            {tab === 'finance' && <Finance isAdmin={user.role === 'admin'} />}
            {tab === 'agreements' && <AgreementsPayments isAdmin={user.role === 'admin'} />}
            {tab === 'settings' && user.role === 'admin' && <SettingsTab />}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
