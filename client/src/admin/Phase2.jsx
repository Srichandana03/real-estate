import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Check, Download, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { api, getToken } from '../lib/api';
import { useApp } from '../lib/store';
import { fmtDate } from '../lib/util';
import { PeriodPicker, PnlCard, rupees, SummaryFigures } from '../pages/Investor';

const DUE = { overdue: ['Overdue', 'bg-clay text-white'], today: ['Due today', 'bg-marigold text-forest-950'], upcoming: ['Upcoming', 'bg-paper'], done: ['Done', 'bg-forest-700 text-white'] };
const card = 'rounded-2xl bg-white p-5 shadow-soft';
function useStaff() {
  const [staff, setStaff] = useState([]);
  useEffect(() => { api('/admin/staff').then((d) => setStaff(d.items)).catch(() => {}); }, []);
  return staff;
}
const todayLocal = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

/* ---------- follow-up tasks ---------- */
function TaskRow({ t, onChange, showLead = true }) {
  const { toast, user } = useApp();
  const [busy, setBusy] = useState(false);
  const act = async (body, msg) => { setBusy(true); try { const d = await api(`/admin/tasks/${t.id}`, { method: 'PUT', body }); onChange(d.item); toast(msg); } catch (e) { toast(e.message, 'warn'); } finally { setBusy(false); } };
  const complete = () => { const outcome = window.prompt('Outcome of this follow-up (optional):', ''); if (outcome !== null) act({ done: true, outcome }, 'Follow-up completed'); };
  const mine = user?.role === 'admin' || t.assigneeId === user?.id || t.createdBy === user?.id;
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-3" data-testid="task" data-task-id={t.id} data-due={t.due}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2"><span className={`chip ${DUE[t.due][1]}`}>{DUE[t.due][0]}</span><b className={t.status === 'done' ? 'text-ink/50 line-through' : ''}>{t.title}</b></div>
        <div className="mt-1 text-sm text-ink/60">Due {fmtDate(t.dueDate)}{t.dueTime ? ` ${t.dueTime}` : ''} · {t.assigneeName || 'Unassigned'}{showLead && t.lead ? <> · <b>{t.lead.name}</b> {t.lead.phone} ({t.lead.id})</> : null}</div>
        {t.note && <div className="text-sm text-ink/70">{t.note}</div>}
        {t.status === 'done' && <div className="text-xs text-ink/50">Completed {fmtDate(t.completedAt)} by {t.completedByName}{t.outcome ? ` — ${t.outcome}` : ''}</div>}
      </div>
      {mine && <div className="flex shrink-0 gap-1.5">{t.status !== 'done' ? <button disabled={busy} className="btn-dark !px-3 !py-1.5 text-sm" onClick={complete}><Check size={14} />Mark done</button> : <button disabled={busy} className="btn-line !px-3 !py-1.5 text-sm" onClick={() => act({ done: false }, 'Reopened')}><RotateCcw size={14} />Reopen</button>}</div>}
    </li>
  );
}

export function LeadTasks({ lead }) {
  const { toast, user } = useApp();
  const staff = useStaff();
  const [items, setItems] = useState(null);
  const [v, setV] = useState({ title: '', dueDate: todayLocal(), dueTime: '', assigneeId: '', note: '' });
  const load = useCallback(() => api(`/admin/tasks?leadId=${lead.id}`).then((d) => setItems(d.items)).catch(() => setItems([])), [lead.id]);
  useEffect(() => { load(); }, [load]);
  const add = async (e) => {
    e.preventDefault();
    try { await api('/admin/tasks', { method: 'POST', body: { ...v, leadId: lead.id, assigneeId: v.assigneeId || user.id } }); toast('Follow-up added'); setV({ ...v, title: '', note: '', dueTime: '' }); load(); } catch (err) { toast(err.message, 'warn'); }
  };
  return (
    <div data-testid="lead-tasks">
      <span className="label">Follow-up tasks</span>
      {items?.length ? <ul className="divide-y divide-forest-900/10 rounded-xl bg-white px-3">{items.map((t) => <TaskRow key={t.id} t={t} showLead={false} onChange={() => load()} />)}</ul> : <p className="text-ink/50">No follow-ups for this lead yet.</p>}
      <form onSubmit={add} className="mt-3 grid gap-2 rounded-xl bg-white p-3 sm:grid-cols-2">
        <input className="field sm:col-span-2" aria-label="Follow-up task" placeholder="e.g. Call back with revised price" required minLength={3} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} />
        <label className="text-xs text-ink/50">Due date<input type="date" aria-label="Due date" className="field" required value={v.dueDate} onChange={(e) => setV({ ...v, dueDate: e.target.value })} /></label>
        <label className="text-xs text-ink/50">Time (optional)<input type="time" aria-label="Due time" className="field" value={v.dueTime} onChange={(e) => setV({ ...v, dueTime: e.target.value })} /></label>
        <label className="text-xs text-ink/50 sm:col-span-2">Assign to<select aria-label="Assign follow-up to" className="field" value={v.assigneeId || user?.id || ''} onChange={(e) => setV({ ...v, assigneeId: e.target.value })}>{staff.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.role}){s.id === user?.id ? ' — me' : ''}</option>)}</select></label>
        <input className="field sm:col-span-2" aria-label="Task note" placeholder="Note (optional)" value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
        <button className="btn-dark sm:col-span-2"><Plus size={15} />Add follow-up</button>
      </form>
    </div>
  );
}

export function FollowUps() {
  const [scope, setScope] = useState('all');
  const [d, setD] = useState(null);
  const load = useCallback(() => api(`/admin/tasks?scope=${scope}`).then(setD).catch(() => setD({ items: [], counts: {} })), [scope]);
  useEffect(() => { load(); }, [load]);
  if (!d) return <div className="skeleton h-40" />;
  const groups = ['overdue', 'today', 'upcoming', 'done'];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-full bg-white p-1 shadow-soft">{[['all', 'All follow-ups'], ['mine', 'Assigned to me']].map(([k, l]) => <button key={k} aria-pressed={scope === k} onClick={() => setScope(k)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${scope === k ? 'bg-forest-900 text-white' : 'text-ink/70'}`}>{l}</button>)}</div>
        <div className="flex gap-2 text-sm" data-testid="task-counts">{groups.slice(0, 3).map((g) => <span key={g} className={`chip ${DUE[g][1]}`}>{DUE[g][0]}: {d.counts[g] || 0}</span>)}</div>
        <span className="text-xs text-ink/50">Today is {fmtDate(d.today)} ({d.timeZone})</span>
      </div>
      <p className="text-sm text-ink/55">Create follow-ups from a lead (Leads → open a lead). Due and overdue items are counted on the dashboard.</p>
      {groups.map((g) => { const xs = d.items.filter((t) => t.due === g); return xs.length ? (
        <section key={g} className={card} data-testid={`tasks-${g}`}><h3 className="font-display text-lg font-bold">{DUE[g][0]} <span className="text-ink/40">({xs.length})</span></h3>
          <ul className="divide-y divide-forest-900/10">{xs.map((t) => <TaskRow key={t.id} t={t} onChange={load} />)}</ul></section>
      ) : null; })}
      {!d.items.length && <p className={`${card} text-center text-ink/50`}>No follow-ups yet.</p>}
    </div>
  );
}

/* ---------- site-visit availability (Settings) ---------- */
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function VisitAvailability() {
  const { toast } = useApp();
  const [v, setV] = useState(null);
  const [closed, setClosed] = useState('');
  useEffect(() => { api('/admin/visit-slots').then((d) => { setV(d.value); setClosed(d.value.closedDates.join('\n')); }).catch(() => {}); }, []);
  if (!v) return null;
  const save = async () => {
    try { const d = await api('/admin/visit-slots', { method: 'PUT', body: { ...v, closedDates: closed.split(/[\s,]+/).filter(Boolean) } }); setV(d.value); toast('Site-visit availability saved'); } catch (e) { toast(e.message, 'warn'); }
  };
  const num = (k, label, hint) => <label className="text-sm">{label}<input type="number" aria-label={label} className="field" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />{hint && <span className="text-xs text-ink/50">{hint}</span>}</label>;
  return (
    <div className={`${card} lg:col-span-2`} data-testid="visit-availability">
      <h3 className="font-display text-lg font-bold">Site-visit availability</h3>
      <p className="text-sm text-ink/55">Customers can only book the slots below. The server checks every booking and reschedule, including requests that arrive at the same moment.</p>
      <label className="mt-3 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={v.enabled} onChange={(e) => setV({ ...v, enabled: e.target.checked })} />Use time slots (off = customers type any date and time, as before)</label>
      <div className="mt-3 flex flex-wrap gap-1.5">{DAYS.map((d, i) => { const on = v.days.includes(i); return <button type="button" key={d} aria-pressed={on} onClick={() => setV({ ...v, days: on ? v.days.filter((x) => x !== i) : [...v.days, i] })} className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${on ? 'border-forest-900 bg-forest-900 text-white' : 'border-forest-900/20'}`}>{d}</button>; })}</div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <label className="text-sm">Opens<input type="time" aria-label="Opens" className="field" value={v.start} onChange={(e) => setV({ ...v, start: e.target.value })} /></label>
        <label className="text-sm">Closes<input type="time" aria-label="Closes" className="field" value={v.end} onChange={(e) => setV({ ...v, end: e.target.value })} /></label>
        {num('slotMinutes', 'Slot length (minutes)')}
        {num('capacity', 'Bookings per slot')}
        <label className="text-sm">Capacity counts<select aria-label="Capacity counts" className="field" value={v.capacityScope} onChange={(e) => setV({ ...v, capacityScope: e.target.value })}><option value="listing">per listing</option><option value="all">across all listings (one team)</option></select></label>
        {num('maxVisitors', 'Max visitors per booking')}
        {num('minNoticeHours', 'Minimum notice (hours)')}
        {num('maxDaysAhead', 'Bookable days ahead')}
      </div>
      <label className="mt-3 block text-sm">Closed dates (one per line, e.g. 2026-12-25)<textarea aria-label="Closed dates" className="field min-h-20" value={closed} onChange={(e) => setClosed(e.target.value)} /></label>
      <button type="button" className="btn-gold mt-4" onClick={save}>Save availability</button>
    </div>
  );
}

// Reschedule a visit to another open slot (staff may book at short notice; capacity still applies).
export function VisitSlotPicker({ visit, onPick }) {
  const [date, setDate] = useState(visit.date);
  const [av, setAv] = useState(null);
  useEffect(() => { api(`/admin/visits/${visit.id}/slots?date=${date}`).then(setAv).catch(() => setAv(null)); }, [visit.id, date, visit.time, visit.status]);
  const day = av?.days?.[0];
  return (
    <div className="mt-4 grid grid-cols-2 gap-2">
      <label className="text-xs text-ink/50">Date<input type="date" aria-label="Reschedule date" className="field !px-2 !py-2 !text-sm" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <label className="text-xs text-ink/50">Time slot
        {av && !av.enabled ? <input type="time" aria-label="Reschedule time" className="field !px-2 !py-2 !text-sm" defaultValue={visit.time} onBlur={(e) => e.target.value && onPick(date, e.target.value)} />
          : <select aria-label="Reschedule time" className="field !px-2 !py-2 !text-sm" value={date === visit.date ? visit.time : ''} onChange={(e) => e.target.value && onPick(date, e.target.value)}>
            <option value="">{day && !day.open ? 'Closed that day' : 'Pick a time'}</option>
            {(day?.slots || []).map((s) => <option key={s.time} value={s.time} disabled={!s.available && !(date === visit.date && s.time === visit.time)}>{s.time} — {date === visit.date && s.time === visit.time ? 'current' : s.available ? `${s.remaining} left` : 'full'}</option>)}
          </select>}
      </label>
    </div>
  );
}

/* ---------- plantation finance: ledger, P&L, milestones, investors ---------- */
const EXPENSE_CATS = ['Saplings and replanting', 'Labour', 'Irrigation and power', 'Fertiliser and crop care', 'Harvest and transport', 'Maintenance', 'Other'];
const INCOME_CATS = ['Produce sales', 'Other income'];
function Ledger({ pid, per, data, reload }) {
  const { toast } = useApp();
  const [v, setV] = useState({ type: 'expense', date: todayLocal(), category: EXPENSE_CATS[0], amount: '', description: '', reference: '', eligible: true });
  const add = async (e) => { e.preventDefault(); try { await api('/admin/ledger', { method: 'POST', body: { ...v, plantationId: pid } }); toast('Entry recorded'); setV({ ...v, amount: '', description: '', reference: '' }); reload(); } catch (err) { toast(err.message, 'warn'); } };
  const voidIt = async (id) => { const reason = window.prompt('Why is this entry being voided? (kept in the record)'); if (!reason) return; try { await api(`/admin/ledger/${id}/void`, { method: 'POST', body: { reason } }); toast('Entry voided'); reload(); } catch (err) { toast(err.message, 'warn'); } };
  const csv = async () => { const q = new URLSearchParams(Object.entries(per).filter(([, x]) => x)).toString(); const r = await fetch(`/api/admin/plantations/${pid}/ledger.csv${q ? `?${q}` : ''}`, { headers: { Authorization: `Bearer ${getToken()}` } }); const u = URL.createObjectURL(await r.blob()); Object.assign(document.createElement('a'), { href: u, download: `${pid}-ledger.csv` }).click(); URL.revokeObjectURL(u); };
  return (
    <div className={card} data-testid="ledger">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-display text-lg font-bold">Ledger entries</h3><button className="btn-line !py-1.5 text-sm" onClick={csv}><Download size={15} />Export CSV</button></div>
      {data.canEdit && (
        <form onSubmit={add} className="mt-3 grid gap-2 rounded-xl bg-paper p-3 sm:grid-cols-3 lg:grid-cols-6">
          <select aria-label="Entry type" className="field" value={v.type} onChange={(e) => setV({ ...v, type: e.target.value, category: (e.target.value === 'income' ? INCOME_CATS : EXPENSE_CATS)[0] })}><option value="income">Income</option><option value="expense">Expense</option></select>
          <input type="date" aria-label="Entry date" className="field" required max={todayLocal()} value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} />
          <input aria-label="Category" className="field" list="ledger-cats" required value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })} />
          <datalist id="ledger-cats">{(v.type === 'income' ? INCOME_CATS : EXPENSE_CATS).map((c) => <option key={c} value={c} />)}</datalist>
          <input aria-label="Amount in rupees" className="field" inputMode="decimal" placeholder="Amount ₹" required value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} />
          <input aria-label="Description" className="field lg:col-span-2" placeholder="Description / invoice no." value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
          {v.type === 'expense' && <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" aria-label="Eligible expense" checked={v.eligible} onChange={(e) => setV({ ...v, eligible: e.target.checked })} />Eligible under the agreement (deducted before the profit split)</label>}
          <button className="btn-dark lg:col-span-1"><Plus size={15} />Record</button>
        </form>
      )}
      {!data.canEdit && <p className="mt-2 text-sm text-ink/55">Only admins can record or void entries.</p>}
      <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[44rem] text-left text-sm"><thead className="text-ink/50"><tr>{['Date', 'Type', 'Category', 'Amount', 'Description', 'Entered by', ''].map((h) => <th key={h} className="py-2 font-medium">{h}</th>)}</tr></thead>
        <tbody>{data.entries.length === 0 && <tr><td colSpan={7} className="py-4 text-center text-ink/50">No entries in this period.</td></tr>}
          {data.entries.map((e) => <tr key={e.id} data-entry-id={e.id} className={`border-t border-forest-900/10 ${e.voided ? 'text-ink/40 line-through' : ''}`}><td className="py-2">{e.date}</td><td>{e.type}{e.type === 'expense' && !e.eligible ? ' (not eligible)' : ''}</td><td>{e.category}</td><td className="tabular-nums">{rupees(e.amountPaise)}</td><td className="max-w-[14rem] truncate">{e.description}{e.voided && <span className="block no-underline">Void: {e.voidReason}</span>}</td><td>{e.createdByName}</td><td>{data.canEdit && !e.voided && <button className="text-xs font-semibold text-clay underline" onClick={() => voidIt(e.id)}>Void</button>}</td></tr>)}</tbody></table></div>
    </div>
  );
}

function Milestones({ pid, isAdmin }) {
  const { toast } = useApp();
  const [items, setItems] = useState([]);
  const [v, setV] = useState({ date: todayLocal(), title: '', description: '', status: 'planned', published: false });
  const load = useCallback(() => api(`/admin/plantations/${pid}/milestones`).then((d) => setItems(d.items)).catch(() => {}), [pid]);
  useEffect(() => { load(); }, [load]);
  const call = async (fn, msg) => { try { await fn(); toast(msg); load(); } catch (e) { toast(e.message, 'warn'); } };
  return (
    <div className={card} data-testid="admin-milestones">
      <h3 className="font-display text-lg font-bold">Milestones</h3>
      <p className="text-sm text-ink/55">Published milestones are shown to this project's investors.</p>
      <ul className="mt-3 divide-y divide-forest-900/10">{items.map((m) => (
        <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm" data-ms-id={m.id}>
          <div><b>{m.date}</b> · {m.title} <span className="chip bg-paper">{m.status}</span> <span className={`chip ${m.published ? 'bg-forest-700 text-white' : 'bg-marigold-soft'}`}>{m.published ? 'published' : 'draft'}</span>{m.description && <div className="text-ink/60">{m.description}</div>}</div>
          {isAdmin && <div className="flex gap-2">
            <select aria-label="Milestone status" className="field !w-auto !py-1 !text-sm" value={m.status} onChange={(e) => call(() => api(`/admin/milestones/${m.id}`, { method: 'PUT', body: { status: e.target.value } }), 'Updated')}>{['planned', 'in progress', 'done'].map((s) => <option key={s}>{s}</option>)}</select>
            <button className="btn-line !px-3 !py-1 text-sm" onClick={() => call(() => api(`/admin/milestones/${m.id}`, { method: 'PUT', body: { published: !m.published } }), m.published ? 'Unpublished' : 'Published')}>{m.published ? 'Unpublish' : 'Publish'}</button>
            <button aria-label="Delete milestone" className="text-clay" onClick={() => window.confirm('Delete this milestone?') && call(() => api(`/admin/milestones/${m.id}`, { method: 'DELETE' }), 'Deleted')}><Trash2 size={15} /></button>
          </div>}
        </li>))}{!items.length && <li className="py-3 text-sm text-ink/50">No milestones yet.</li>}</ul>
      {isAdmin && <form className="mt-3 grid gap-2 rounded-xl bg-paper p-3 sm:grid-cols-4" onSubmit={(e) => { e.preventDefault(); call(() => api('/admin/milestones', { method: 'POST', body: { ...v, plantationId: pid } }), 'Milestone added').then(() => setV({ ...v, title: '', description: '' })); }}>
        <input type="date" aria-label="Milestone date" className="field" required value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} />
        <input aria-label="Milestone title" className="field sm:col-span-3" placeholder="e.g. Drip irrigation installed on blocks A–C" required minLength={3} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} />
        <input aria-label="Milestone description" className="field sm:col-span-2" placeholder="Details (optional)" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} />
        <select aria-label="New milestone status" className="field" value={v.status} onChange={(e) => setV({ ...v, status: e.target.value })}>{['planned', 'in progress', 'done'].map((s) => <option key={s}>{s}</option>)}</select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" aria-label="Publish to investors" checked={v.published} onChange={(e) => setV({ ...v, published: e.target.checked })} />Publish to investors</label>
        <button className="btn-dark sm:col-span-4"><Plus size={15} />Add milestone</button>
      </form>}
    </div>
  );
}

function Investors({ pid, isAdmin }) {
  const { toast } = useApp();
  const [items, setItems] = useState([]);
  const [v, setV] = useState({ email: '', amount: '', units: '', since: '' });
  const load = useCallback(() => api(`/admin/plantations/${pid}/investors`).then((d) => setItems(d.items)).catch(() => {}), [pid]);
  useEffect(() => { load(); }, [load]);
  const add = async (e) => { e.preventDefault(); try { await api(`/admin/plantations/${pid}/investors`, { method: 'POST', body: v }); toast('Investor linked'); setV({ email: '', amount: '', units: '', since: '' }); load(); } catch (err) { toast(err.message, 'warn'); } };
  return (
    <div className={card} data-testid="admin-investors">
      <h3 className="font-display text-lg font-bold">Investors in this project</h3>
      <p className="text-sm text-ink/55">Linked accounts see this project's published milestones and results under My account → My investments. Accounts must have confirmed their email.</p>
      <ul className="mt-3 divide-y divide-forest-900/10">{items.map((i) => <li key={i.userId} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"><div><b>{i.name}</b> · {i.email}{i.amountPaise ? ` · ${rupees(i.amountPaise)}` : ''}{i.units ? ` · ${i.units}` : ''}{i.since ? ` · since ${i.since}` : ''}</div>{isAdmin && <button className="text-sm font-semibold text-clay underline" onClick={async () => { if (window.confirm(`Remove ${i.name}'s access to this project?`)) { await api(`/admin/plantations/${pid}/investors/${i.userId}`, { method: 'DELETE' }); load(); } }}>Remove</button>}</li>)}{!items.length && <li className="py-3 text-sm text-ink/50">No investors linked yet.</li>}</ul>
      {isAdmin && <form onSubmit={add} className="mt-3 grid gap-2 rounded-xl bg-paper p-3 sm:grid-cols-4">
        <input type="email" aria-label="Investor email" className="field sm:col-span-2" placeholder="Investor's account email" required value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
        <input aria-label="Investment amount" className="field" placeholder="Amount ₹ (optional)" value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} />
        <input aria-label="Units" className="field" placeholder="Units, e.g. 2 quarter-acres" value={v.units} onChange={(e) => setV({ ...v, units: e.target.value })} />
        <label className="text-xs text-ink/50">Investor since<input type="date" aria-label="Investor since" className="field" value={v.since} onChange={(e) => setV({ ...v, since: e.target.value })} /></label>
        <button className="btn-dark sm:col-span-3"><Plus size={15} />Link investor</button>
      </form>}
    </div>
  );
}

export function Finance({ isAdmin }) {
  const [plants, setPlants] = useState([]);
  const [pid, setPid] = useState('');
  const [per, setPer] = useState({ from: '', to: '' });
  const [data, setData] = useState(null);
  useEffect(() => { api('/admin/plantations').then((d) => { setPlants(d.items); setPid((x) => x || d.items[0]?.id || ''); }).catch(() => {}); }, []);
  const load = useCallback(() => { if (!pid) return; const q = new URLSearchParams(Object.entries(per).filter(([, x]) => x)).toString(); api(`/admin/plantations/${pid}/finance${q ? `?${q}` : ''}`).then(setData).catch(() => setData(null)); }, [pid, per]);
  useEffect(() => { load(); }, [load]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">Project<select aria-label="Plantation project" className="field !w-auto" value={pid} onChange={(e) => setPid(e.target.value)}>{plants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <PeriodPicker value={per} onChange={setPer} />
      </div>
      {data && <div className="grid gap-5 lg:grid-cols-2"><PnlCard pnl={data.pnl} title={`Profit and loss — ${data.project.name}`} /><div className="space-y-5"><SummaryFigures s={data.summary} /><div className={`${card} text-sm text-ink/65`}><CalendarClock size={16} className="mb-1 inline" /> The split uses this project's current ratio ({data.project.share.investorPct}:{data.project.share.operatorPct}). Change it in Plantations → Edit.</div></div></div>}
      {data && <Ledger pid={pid} per={per} data={data} reload={load} />}
      {pid && <div className="grid gap-5 lg:grid-cols-2"><Milestones pid={pid} isAdmin={isAdmin} /><Investors pid={pid} isAdmin={isAdmin} /></div>}
    </div>
  );
}

/* ---------- agreements (sandbox signing) and payments (sandbox gateway) ---------- */
const SAMPLE_TEMPLATE = `PLANTATION PARTICIPATION AGREEMENT (SAMPLE — replace with lawyer-approved text)

Date: {{date}}
Between {{company_name}} ("the Operator") and {{party_name}} ({{party_email}}) ("the Participant").

1. Project: {{project_name}}.
2. Participation amount: {{amount}}.
3. Net profit means project revenue less eligible project expenses for the period, as certified in the annual project statement. It is shared in the ratio stated for the project. No return is guaranteed.
4. Payment frequency: {{payment_frequency}}.`;
const agTone = (s) => (/countersigned|paid/.test(s) ? 'bg-forest-700 text-white' : /accepted/.test(s) ? 'bg-leaf text-forest-950' : /declined|voided|failed|cancelled/.test(s) ? 'bg-clay text-white' : 'bg-marigold-soft');
export function AgreementsPayments({ isAdmin }) {
  const { toast } = useApp();
  const [tpl, setTpl] = useState({ items: [], placeholders: [] });
  const [ags, setAgs] = useState([]);
  const [pays, setPays] = useState([]);
  const [plants, setPlants] = useState([]);
  const [nt, setNt] = useState({ title: '', kind: 'plantation', body: SAMPLE_TEMPLATE });
  const [na, setNa] = useState({ templateId: '', email: '', plantationId: '', amount: '', fields: {} });
  const [np, setNp] = useState({ email: '', amount: '', purpose: '', agreementId: '', dueDate: '' });
  const load = useCallback(() => {
    api('/admin/agreement-templates').then(setTpl).catch(() => {});
    api('/admin/agreements').then((d) => setAgs(d.items)).catch(() => {});
    api('/admin/payments').then((d) => setPays(d.items)).catch(() => {});
  }, []);
  useEffect(() => { load(); api('/admin/plantations').then((d) => setPlants(d.items)).catch(() => {}); }, [load]);
  const call = async (fn, msg) => { try { await fn(); toast(msg); load(); return true; } catch (e) { toast(e.message, 'warn'); return false; } };
  const curTpl = tpl.items.find((x) => x.id === na.templateId);
  const pdf = async (url, name) => { const r = await fetch(url, { headers: { Authorization: `Bearer ${getToken()}` } }); const u = URL.createObjectURL(await r.blob()); Object.assign(document.createElement('a'), { href: u, download: name }).click(); URL.revokeObjectURL(u); };
  return (
    <div className="space-y-5" data-testid="agreements-admin">
      <p className="rounded-2xl border border-marigold/50 bg-marigold-soft px-4 py-3 text-sm">Sandbox mode: agreements are accepted by click and typed name (no e-signature provider) and payments use a built-in test gateway that moves no money. Live signing and live payments are switched off.</p>
      {isAdmin && (
        <div className={card}>
          <h3 className="font-display text-lg font-bold">New agreement template</h3>
          <p className="text-sm text-ink/55">Placeholders: {tpl.placeholders.map((p) => `{{${p}}}`).join(' ')}. Any other {'{{name}}'} becomes a field to fill in per agreement.</p>
          <form className="mt-3 grid gap-2 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); call(() => api('/admin/agreement-templates', { method: 'POST', body: nt }), 'Template saved').then((x) => x && setNt({ ...nt, title: '' })); }}>
            <input aria-label="Template title" className="field sm:col-span-2" placeholder="Template title" required value={nt.title} onChange={(e) => setNt({ ...nt, title: e.target.value })} />
            <select aria-label="Template kind" className="field" value={nt.kind} onChange={(e) => setNt({ ...nt, kind: e.target.value })}>{['plantation', 'lease', 'rental', 'sale', 'project', 'other'].map((k) => <option key={k}>{k}</option>)}</select>
            <textarea aria-label="Template body" className="field min-h-48 font-mono text-xs sm:col-span-3" value={nt.body} onChange={(e) => setNt({ ...nt, body: e.target.value })} />
            <button className="btn-dark sm:col-span-3"><Plus size={15} />Save template</button>
          </form>
        </div>
      )}
      <div className={card}>
        <h3 className="font-display text-lg font-bold">Agreements</h3>
        {isAdmin && (
          <form className="mt-3 grid gap-2 rounded-xl bg-paper p-3 sm:grid-cols-4" onSubmit={(e) => { e.preventDefault(); call(() => api('/admin/agreements', { method: 'POST', body: na }), 'Draft agreement created'); }}>
            <select aria-label="Agreement template" className="field" required value={na.templateId} onChange={(e) => setNa({ ...na, templateId: e.target.value, fields: {} })}><option value="">Choose template</option>{tpl.items.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select>
            <input aria-label="Customer email" type="email" className="field" placeholder="Customer's account email" required value={na.email} onChange={(e) => setNa({ ...na, email: e.target.value })} />
            <select aria-label="Agreement project" className="field" value={na.plantationId} onChange={(e) => setNa({ ...na, plantationId: e.target.value })}><option value="">No project</option>{plants.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            <input aria-label="Agreement amount" className="field" placeholder="Amount ₹ (optional)" value={na.amount} onChange={(e) => setNa({ ...na, amount: e.target.value })} />
            {(curTpl?.customFields || []).map((f) => <input key={f} aria-label={`Field ${f}`} className="field sm:col-span-2" placeholder={f.replace(/_/g, ' ')} required value={na.fields[f] || ''} onChange={(e) => setNa({ ...na, fields: { ...na.fields, [f]: e.target.value } })} />)}
            <button className="btn-dark sm:col-span-4"><Plus size={15} />Create draft</button>
          </form>
        )}
        <ul className="mt-3 divide-y divide-forest-900/10">{ags.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm" data-agreement-id={a.id}>
            <div><b>{a.title}</b> · {a.partyName} <span className="text-ink/50">({a.id})</span><div className="text-xs text-ink/50">{a.acceptance ? `Accepted ${new Date(a.acceptance.at).toLocaleString('en-IN')} as "${a.acceptance.typedName}"` : a.sentAt ? `Sent ${fmtDate(a.sentAt)}` : 'Draft'}{a.voidReason ? ` · void: ${a.voidReason}` : ''}{a.declineReason ? ` · declined: ${a.declineReason}` : ''}</div></div>
            <div className="flex flex-wrap items-center gap-1.5"><span className={`chip ${agTone(a.status)}`}>{a.status}</span>
              {isAdmin && a.status === 'draft' && <button className="btn-dark !px-3 !py-1 text-xs" onClick={() => call(() => api(`/admin/agreements/${a.id}/send`, { method: 'POST' }), 'Sent to the customer')}>Send</button>}
              {isAdmin && a.status === 'accepted' && <button className="btn-dark !px-3 !py-1 text-xs" onClick={() => call(() => api(`/admin/agreements/${a.id}/countersign`, { method: 'POST' }), 'Countersigned')}>Countersign</button>}
              {isAdmin && !['countersigned', 'voided'].includes(a.status) && <button className="text-xs font-semibold text-clay underline" onClick={() => { const reason = window.prompt('Reason for voiding'); if (reason) call(() => api(`/admin/agreements/${a.id}/void`, { method: 'POST', body: { reason } }), 'Voided'); }}>Void</button>}
              <button className="btn-line !px-3 !py-1 text-xs" onClick={() => pdf(`/api/agreements/${a.id}/pdf`, `${a.id}.pdf`)}><Download size={13} />PDF</button>
            </div>
          </li>))}{!ags.length && <li className="py-3 text-sm text-ink/50">No agreements yet.</li>}</ul>
      </div>
      <div className={card}>
        <h3 className="font-display text-lg font-bold">Payment requests (sandbox)</h3>
        {isAdmin && (
          <form className="mt-3 grid gap-2 rounded-xl bg-paper p-3 sm:grid-cols-5" onSubmit={(e) => { e.preventDefault(); call(() => api('/admin/payments', { method: 'POST', body: np }), 'Payment request created').then((x) => x && setNp({ ...np, amount: '', purpose: '' })); }}>
            <input aria-label="Payer email" type="email" className="field" placeholder="Customer's account email" required value={np.email} onChange={(e) => setNp({ ...np, email: e.target.value })} />
            <input aria-label="Payment amount" className="field" placeholder="Amount ₹" required value={np.amount} onChange={(e) => setNp({ ...np, amount: e.target.value })} />
            <input aria-label="Payment purpose" className="field sm:col-span-2" placeholder="What it is for" required value={np.purpose} onChange={(e) => setNp({ ...np, purpose: e.target.value })} />
            <select aria-label="Payment agreement" className="field" value={np.agreementId} onChange={(e) => setNp({ ...np, agreementId: e.target.value })}><option value="">No agreement</option>{ags.filter((a) => a.partyEmail === np.email.toLowerCase()).map((a) => <option key={a.id} value={a.id}>{a.id}</option>)}</select>
            <button className="btn-dark sm:col-span-5"><Plus size={15} />Create payment request</button>
          </form>
        )}
        <ul className="mt-3 divide-y divide-forest-900/10">{pays.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm" data-payment-id={p.id}>
            <div><b>{p.purpose}</b> · {p.partyName} · {rupees(p.amountPaise)} <span className="text-ink/50">({p.id}{p.agreementId ? ` · ${p.agreementId}` : ''})</span>{p.receiptNo && <div className="text-xs text-ink/50">Receipt {p.receiptNo} · {new Date(p.paidAt).toLocaleString('en-IN')}</div>}</div>
            <div className="flex items-center gap-1.5"><span className={`chip ${agTone(p.status)}`}>{p.status}</span>
              {isAdmin && !['paid', 'cancelled'].includes(p.status) && <button className="text-xs font-semibold text-clay underline" onClick={() => call(() => api(`/admin/payments/${p.id}/cancel`, { method: 'POST' }), 'Cancelled')}>Cancel</button>}
              {p.status === 'paid' && <button className="btn-line !px-3 !py-1 text-xs" onClick={() => pdf(`/api/payments/${p.id}/receipt`, `${p.receiptNo}.pdf`)}><Download size={13} />Receipt</button>}
            </div>
          </li>))}{!pays.length && <li className="py-3 text-sm text-ink/50">No payment requests yet.</li>}</ul>
      </div>
    </div>
  );
}
