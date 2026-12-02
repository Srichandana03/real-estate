// Phase 2 back office: CRM follow-up tasks, site-visit time slots, plantation ledger + P&L,
// project milestones and the investor dashboard.
//
// Money is stored as integer paise (₹1 = 100 paise) so totals are exact.
// Dates are calendar dates (YYYY-MM-DD) in the business time zone (BUSINESS_TZ, default Asia/Kolkata).
import crypto from 'crypto';

export const TZ = process.env.BUSINESS_TZ || 'Asia/Kolkata';
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function zonedNow(ms = Date.now()) {
  const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
// "2026-12-05" + "10:00" in the business time zone -> epoch milliseconds
export function zonedToMs(date, time) {
  const [y, m, d] = date.split('-').map(Number), [hh, mm] = time.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const offset = (ms) => { const z = zonedNow(ms); return Date.UTC(+z.date.slice(0, 4), +z.date.slice(5, 7) - 1, +z.date.slice(8, 10), +z.time.slice(0, 2), +z.time.slice(3, 5)) - Math.floor(ms / 60000) * 60000; };
  let ms = guess - offset(guess);
  ms = guess - offset(ms);
  return ms;
}
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
const isTime = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const fromMin = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
// "1,23,456.78" / 1234.5 -> paise; null when invalid
export function toPaise(v) {
  const s = String(v ?? '').replace(/[,\s₹]/g, '');
  if (!/^\d{1,11}(\.\d{1,2})?$/.test(s)) return null;
  const [r, p = ''] = s.split('.');
  return Number(r) * 100 + Number(p.padEnd(2, '0'));
}

// ---------- site-visit slots ----------
// The requirements list the request fields and admin actions (§19) but no booking rules, so every
// rule is a setting. These defaults are what the tests used.
export const DEFAULT_VISIT_SLOTS = { enabled: true, days: [1, 2, 3, 4, 5, 6], start: '10:00', end: '18:00', slotMinutes: 60, capacity: 2, capacityScope: 'listing', maxVisitors: 10, minNoticeHours: 12, maxDaysAhead: 30, closedDates: [] };
export const VISIT_ACTIVE = ['Requested', 'Approved', 'Rescheduled'];

export function createPhase2(h) {
  const { D, db, clean, bad, auth, staff, adminOnly, notify, notifyUser, tellCustomer, publicUser } = h;
  const cfg = () => ({ ...DEFAULT_VISIT_SLOTS, ...(D().settings.visitSlots || {}) });
  const slotTimes = (c) => { const out = []; for (let m = toMin(c.start); m + c.slotMinutes <= toMin(c.end); m += c.slotMinutes) out.push(fromMin(m)); return out; };
  const taken = (date, time, itemId, excludeId, c = cfg()) => D().visits.filter((v) => v.id !== excludeId && VISIT_ACTIVE.includes(v.status) && v.date === date && v.time === time && (c.capacityScope === 'all' || (v.itemId || '') === (itemId || ''))).length;
  // Returns '' when the slot can be booked, otherwise the reason. `admin` skips the notice and
  // booking-window rules (staff may fit a visit in at short notice) but never capacity or opening hours.
  function slotProblem({ date, time, itemId, visitors = 1, excludeId, admin = false }) {
    const c = cfg(), now = zonedNow();
    if (!isDate(date)) return 'Please choose a date.';
    if (!isTime(time)) return 'Please choose a time.';
    if (!c.enabled) return date < now.date && !admin ? 'Please choose a date from today onwards.' : '';
    if (!admin) {
      if (date < now.date) return 'Please choose a date from today onwards.';
      if (date > addDays(now.date, c.maxDaysAhead)) return `Visits can be booked up to ${c.maxDaysAhead} days ahead.`;
      if (zonedToMs(date, time) - Date.now() < c.minNoticeHours * 3600e3) return `Please book at least ${c.minNoticeHours} hours ahead.`;
      if (visitors > c.maxVisitors) return `Up to ${c.maxVisitors} visitors per booking.`;
    }
    if (!c.days.includes(weekday(date)) || c.closedDates.includes(date)) return 'Site visits are not available on that day. Please pick another date.';
    if (!slotTimes(c).includes(time)) return 'Please pick one of the available times.';
    if (taken(date, time, itemId, excludeId, c) >= c.capacity) return 'Sorry, that time has just been booked. Please pick another slot.';
    return '';
  }
  function availability({ itemId = '', from, days = 14, excludeId, admin = false }) {
    const c = cfg(), now = zonedNow();
    const start = isDate(from) && from > now.date ? from : now.date;
    const out = [];
    for (let i = 0; i < Math.min(Math.max(days, 1), 60); i++) {
      const date = addDays(start, i);
      const open = c.enabled && c.days.includes(weekday(date)) && !c.closedDates.includes(date) && (admin || date <= addDays(now.date, c.maxDaysAhead));
      const slots = open ? slotTimes(c).map((time) => {
        const remaining = Math.max(0, c.capacity - taken(date, time, itemId, excludeId, c));
        const tooSoon = !admin && zonedToMs(date, time) - Date.now() < c.minNoticeHours * 3600e3;
        return { time, remaining, available: remaining > 0 && !tooSoon };
      }) : [];
      out.push({ date, open, slots });
    }
    return { enabled: c.enabled, timeZone: TZ, maxVisitors: c.maxVisitors, minNoticeHours: c.minNoticeHours, days: out };
  }
  function validSlotConfig(b) {
    const c = { ...cfg() };
    if (b.enabled !== undefined) c.enabled = !!b.enabled;
    if (Array.isArray(b.days)) c.days = [...new Set(b.days.map(Number).filter((d) => d >= 0 && d <= 6))].sort();
    for (const k of ['start', 'end']) if (b[k] !== undefined) { if (!isTime(b[k])) return { error: 'Opening times must look like 10:00.' }; c[k] = b[k]; }
    const num = (k, lo, hi) => { if (b[k] === undefined) return ''; const n = Number(b[k]); if (!Number.isInteger(n) || n < lo || n > hi) return `${k} must be a whole number from ${lo} to ${hi}.`; c[k] = n; return ''; };
    for (const [k, lo, hi] of [['slotMinutes', 15, 240], ['capacity', 1, 50], ['maxVisitors', 1, 50], ['minNoticeHours', 0, 168], ['maxDaysAhead', 1, 180]]) { const e = num(k, lo, hi); if (e) return { error: e }; }
    if (b.capacityScope !== undefined) { if (!['listing', 'all'].includes(b.capacityScope)) return { error: 'capacityScope must be listing or all.' }; c.capacityScope = b.capacityScope; }
    if (Array.isArray(b.closedDates)) { const bad2 = b.closedDates.find((d) => !isDate(d)); if (bad2) return { error: `Closed date ${clean(bad2, 20)} is not a valid date.` }; c.closedDates = [...new Set(b.closedDates)].sort().slice(0, 200); }
    if (toMin(c.end) - toMin(c.start) < c.slotMinutes) return { error: 'The day must be at least one slot long.' };
    if (c.enabled && !c.days.length) return { error: 'Choose at least one day, or switch time slots off.' };
    return { value: c };
  }

  // ---------- follow-up tasks ----------
  const staffUsers = () => D().users.filter((u) => ['admin', 'sales'].includes(u.role));
  function taskView(t) {
    const now = zonedNow();
    const l = D().leads.find((x) => x.id === t.leadId);
    const who = (id) => D().users.find((u) => u.id === id)?.name || '';
    let due = 'upcoming';
    if (t.status === 'done') due = 'done';
    else if (t.dueDate < now.date || (t.dueDate === now.date && t.dueTime && t.dueTime < now.time)) due = 'overdue';
    else if (t.dueDate === now.date) due = 'today';
    return { ...t, due, assigneeName: who(t.assigneeId), createdByName: who(t.createdBy), completedByName: who(t.completedBy), lead: l ? { id: l.id, name: l.name, phone: l.phone, status: l.status, itemTitle: l.itemTitle } : null };
  }
  const canEditTask = (u, t) => u.role === 'admin' || t.assigneeId === u.id || t.createdBy === u.id;
  const leadNote = (l, text, by) => { l.notes ??= []; l.notes.push({ text: clean(text, 600), by, at: new Date().toISOString() }); };

  // ---------- ledger ----------
  const LEDGER_TYPES = ['income', 'expense'];
  function pnl(p, from, to) {
    const inPeriod = (e) => !e.voided && e.plantationId === p.id && (!from || e.date >= from) && (!to || e.date <= to);
    const rows = D().ledger.filter(inPeriod);
    const sum = (f) => rows.filter(f).reduce((a, e) => a + e.amountPaise, 0);
    const revenue = sum((e) => e.type === 'income');
    const eligibleExpenses = sum((e) => e.type === 'expense' && e.eligible !== false);
    const otherExpenses = sum((e) => e.type === 'expense' && e.eligible === false);
    const net = revenue - eligibleExpenses;
    const pct = Number(p.share?.investorPct) || 0;
    // Shares are only calculated on a profit. The investor side is rounded down to the paisa and the
    // operator side gets the remainder, so the two always add up to the net profit exactly.
    const investorShare = net > 0 ? Math.floor((net * pct) / 100) : 0;
    const operatorShare = net > 0 ? net - investorShare : 0;
    const byCategory = {};
    const byMonth = {};
    for (const e of rows) {
      const k = `${e.type}:${e.category}`;
      byCategory[k] = (byCategory[k] || 0) + e.amountPaise;
      const m = e.date.slice(0, 7);
      byMonth[m] ??= { month: m, revenue: 0, eligibleExpenses: 0, otherExpenses: 0 };
      if (e.type === 'income') byMonth[m].revenue += e.amountPaise; else if (e.eligible === false) byMonth[m].otherExpenses += e.amountPaise; else byMonth[m].eligibleExpenses += e.amountPaise;
    }
    return {
      period: { from: from || '', to: to || '' }, entries: rows.length, currency: 'INR', unit: 'paise',
      revenue, eligibleExpenses, otherExpenses, net, result: net > 0 ? 'profit' : net < 0 ? 'loss' : 'break-even',
      share: { investorPct: pct, operatorPct: 100 - pct, investorLabel: p.share?.investorLabel, operatorLabel: p.share?.operatorLabel, investorShare, operatorShare },
      lossNote: net < 0 ? (p.terms?.lossSharing || 'Losses are handled as set out in the project agreement.') : '',
      byCategory: Object.entries(byCategory).map(([k, v]) => ({ type: k.split(':')[0], category: k.slice(k.indexOf(':') + 1), amountPaise: v })).sort((a, b) => a.type.localeCompare(b.type) || b.amountPaise - a.amountPaise),
      byMonth: Object.values(byMonth).sort((a, b) => a.month.localeCompare(b.month)).map((m) => ({ ...m, net: m.revenue - m.eligibleExpenses })),
    };
  }
  const period = (q) => {
    const from = q.from ? String(q.from) : '', to = q.to ? String(q.to) : '';
    if ((from && !isDate(from)) || (to && !isDate(to))) return { error: 'Dates must look like 2026-04-01.' };
    if (from && to && from > to) return { error: 'The start date is after the end date.' };
    return { from, to };
  };
  // The figures typed into the plantation form before the ledger existed. Kept as they are.
  const summaryFigures = (p) => ({ label: 'Summary figures (entered by the team; not built from ledger entries)', totalInvestment: p.financials?.totalInvestment || 0, revenue: p.financials?.revenue || 0, expenses: p.financials?.expenses || 0, progress: p.financials?.progress || 0, unit: 'rupees' });

  // ---------- investors ----------
  const investorsOf = (pid) => D().users.filter((u) => (u.investments || []).some((x) => x.plantationId === pid));
  const myInvestment = (u, pid) => (u.investments || []).find((x) => x.plantationId === pid);

  function register(app) {
    // ===== site-visit slots =====
    app.get('/api/visits/slots', (req, res) => {
      const itemId = clean(req.query.itemId, 20);
      res.json(availability({ itemId, from: String(req.query.from || ''), days: Number(req.query.days) || 14 }));
    });
    app.get('/api/admin/visits/:id/slots', staff, (req, res) => {
      const v = D().visits.find((x) => x.id === req.params.id);
      if (!v) return bad(res, 'Not found.', 404);
      res.json(availability({ itemId: v.itemId, from: String(req.query.date || v.date), days: Number(req.query.days) || 1, excludeId: v.id, admin: true }));
    });
    app.get('/api/admin/visit-slots', staff, (req, res) => res.json({ value: cfg(), defaults: DEFAULT_VISIT_SLOTS, timeZone: TZ }));
    app.put('/api/admin/visit-slots', adminOnly, async (req, res) => {
      const r = validSlotConfig(req.body || {});
      if (r.error) return bad(res, r.error);
      D().settings.visitSlots = r.value;
      await db.commit();
      res.json({ value: r.value });
    });
    // A signed-in customer cancels their own upcoming visit; the slot becomes free again.
    app.post('/api/my/visits/:id/cancel', auth(), async (req, res) => {
      const v = D().visits.find((x) => x.id === req.params.id && !!x.userId && x.userId === req.user.id);
      if (!v) return bad(res, 'Visit not found.', 404);
      if (!VISIT_ACTIVE.includes(v.status)) return bad(res, `This visit is already ${v.status.toLowerCase()}.`, 409);
      v.status = 'Cancelled'; v.cancelledAt = new Date().toISOString(); v.cancelledBy = 'customer';
      notify(`Site visit ${v.id} cancelled by ${v.name} — ${v.itemTitle || 'general'} on ${v.date} at ${v.time}`, '/admin?tab=visits', v);
      tellCustomer(v, 'Your site visit is cancelled', `Your visit to "${v.itemTitle || 'our property'}" on ${v.date} at ${v.time} has been cancelled as you asked. You can book another time on our website.`);
      await db.commit();
      res.json({ item: { id: v.id, status: v.status } });
    });

    // ===== follow-up tasks =====
    app.get('/api/admin/staff', staff, (req, res) => res.json({ items: staffUsers().map((u) => ({ id: u.id, name: u.name, role: u.role })) }));
    app.get('/api/admin/tasks', staff, (req, res) => {
      let items = D().tasks.map(taskView);
      if (req.query.leadId) items = items.filter((t) => t.leadId === req.query.leadId);
      if (req.query.scope === 'mine') items = items.filter((t) => t.assigneeId === req.user.id);
      if (req.query.status === 'open') items = items.filter((t) => t.status !== 'done');
      if (req.query.status === 'done') items = items.filter((t) => t.status === 'done');
      const rank = { overdue: 0, today: 1, upcoming: 2, done: 3 };
      items.sort((a, b) => rank[a.due] - rank[b.due] || (a.due === 'done' ? b.completedAt.localeCompare(a.completedAt) : `${a.dueDate} ${a.dueTime || '99:99'}`.localeCompare(`${b.dueDate} ${b.dueTime || '99:99'}`)));
      const counts = { overdue: 0, today: 0, upcoming: 0, done: 0 };
      D().tasks.map(taskView).filter((t) => req.query.scope !== 'mine' || t.assigneeId === req.user.id).forEach((t) => counts[t.due]++);
      res.json({ items, counts, today: zonedNow().date, timeZone: TZ });
    });
    app.post('/api/admin/tasks', staff, async (req, res) => {
      const b = req.body || {};
      const l = D().leads.find((x) => x.id === b.leadId);
      if (!l) return bad(res, 'Lead not found.', 404);
      const title = clean(b.title, 140);
      if (title.length < 3) return bad(res, 'Please describe the follow-up (at least 3 characters).');
      if (!isDate(b.dueDate)) return bad(res, 'Please choose a due date.');
      if (b.dueTime && !isTime(b.dueTime)) return bad(res, 'Due time must look like 14:30.');
      const assignee = staffUsers().find((u) => u.id === (b.assigneeId || req.user.id));
      if (!assignee) return bad(res, 'Tasks can only be assigned to staff accounts.');
      const t = { id: db.nextId('task', 'T'), leadId: l.id, title, note: clean(b.note, 600), dueDate: b.dueDate, dueTime: b.dueTime || '', assigneeId: assignee.id, status: 'open', createdBy: req.user.id, createdAt: new Date().toISOString(), completedAt: '', completedBy: '', outcome: '' };
      D().tasks.unshift(t);
      leadNote(l, `Follow-up scheduled for ${t.dueDate}${t.dueTime ? ' ' + t.dueTime : ''}: ${title} (assigned to ${assignee.name})`, req.user.name);
      notify(`Follow-up ${t.id} for ${l.name} assigned to ${assignee.name}, due ${t.dueDate}`, '/admin?tab=followups');
      await db.commit();
      res.json({ item: taskView(t) });
    });
    app.put('/api/admin/tasks/:id', staff, async (req, res) => {
      const t = D().tasks.find((x) => x.id === req.params.id);
      if (!t) return bad(res, 'Task not found.', 404);
      if (!canEditTask(req.user, t)) return bad(res, 'Only the person it is assigned to, its creator or an admin can change this task.', 403);
      const b = req.body || {};
      const l = D().leads.find((x) => x.id === t.leadId);
      if (b.title !== undefined) { const x = clean(b.title, 140); if (x.length < 3) return bad(res, 'Please describe the follow-up.'); t.title = x; }
      if (b.dueDate !== undefined) { if (!isDate(b.dueDate)) return bad(res, 'Please choose a due date.'); t.dueDate = b.dueDate; }
      if (b.dueTime !== undefined) { if (b.dueTime && !isTime(b.dueTime)) return bad(res, 'Due time must look like 14:30.'); t.dueTime = b.dueTime || ''; }
      if (b.note !== undefined) t.note = clean(b.note, 600);
      if (b.assigneeId !== undefined) { const a = staffUsers().find((u) => u.id === b.assigneeId); if (!a) return bad(res, 'Tasks can only be assigned to staff accounts.'); if (a.id !== t.assigneeId && l) leadNote(l, `Follow-up "${t.title}" reassigned to ${a.name}`, req.user.name); t.assigneeId = a.id; }
      if (b.done === true && t.status !== 'done') {
        t.status = 'done'; t.completedAt = new Date().toISOString(); t.completedBy = req.user.id; t.outcome = clean(b.outcome, 600);
        if (l) leadNote(l, `Follow-up completed: ${t.title}${t.outcome ? ` — ${t.outcome}` : ''}`, req.user.name);
      } else if (b.done === false && t.status === 'done') {
        t.status = 'open'; t.completedAt = ''; t.completedBy = ''; t.outcome = '';
        if (l) leadNote(l, `Follow-up reopened: ${t.title}`, req.user.name);
      }
      await db.commit();
      res.json({ item: taskView(t) });
    });
    app.delete('/api/admin/tasks/:id', adminOnly, async (req, res) => {
      const n = D().tasks.length;
      D().tasks = D().tasks.filter((x) => x.id !== req.params.id);
      if (D().tasks.length === n) return bad(res, 'Task not found.', 404);
      await db.commit();
      res.json({ ok: true });
    });

    // ===== plantation ledger and P&L =====
    const plant = (id) => D().plantations.find((p) => p.id === id);
    app.get('/api/admin/plantations/:id/finance', staff, (req, res) => {
      const p = plant(req.params.id);
      if (!p) return bad(res, 'Project not found.', 404);
      const per = period(req.query);
      if (per.error) return bad(res, per.error);
      const entries = D().ledger.filter((e) => e.plantationId === p.id && (!per.from || e.date >= per.from) && (!per.to || e.date <= per.to)).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
      res.json({ project: { id: p.id, name: p.name, share: p.share, lossSharing: p.terms?.lossSharing || '' }, pnl: pnl(p, per.from, per.to), summary: summaryFigures(p), entries, canEdit: req.user.role === 'admin' });
    });
    app.post('/api/admin/ledger', adminOnly, async (req, res) => {
      const b = req.body || {};
      const p = plant(b.plantationId);
      if (!p) return bad(res, 'Choose a plantation project.');
      if (!LEDGER_TYPES.includes(b.type)) return bad(res, 'Choose income or expense.');
      if (!isDate(b.date)) return bad(res, 'Please give the date of the income or expense.');
      if (b.date > zonedNow().date) return bad(res, 'Ledger entries cannot be dated in the future.');
      const amountPaise = toPaise(b.amount);
      if (!amountPaise) return bad(res, 'Amount must be a positive number of rupees, with up to 2 decimals.');
      const category = clean(b.category, 60);
      if (!category) return bad(res, 'Please give a category.');
      const e = { id: db.nextId('ledger', 'LE'), plantationId: p.id, date: b.date, type: b.type, category, amountPaise, description: clean(b.description, 300), reference: clean(b.reference, 80), eligible: b.type === 'expense' ? b.eligible !== false : true, voided: false, voidReason: '', createdBy: req.user.id, createdByName: req.user.name, createdAt: new Date().toISOString() };
      D().ledger.unshift(e);
      await db.commit();
      res.json({ item: e });
    });
    // Entries are never edited or deleted: a mistake is voided (with a reason) and re-entered, so
    // the record of what was reported stays intact.
    app.post('/api/admin/ledger/:id/void', adminOnly, async (req, res) => {
      const e = D().ledger.find((x) => x.id === req.params.id);
      if (!e) return bad(res, 'Entry not found.', 404);
      if (e.voided) return bad(res, 'This entry is already void.', 409);
      const reason = clean(req.body?.reason, 200);
      if (reason.length < 3) return bad(res, 'Please give a reason for voiding the entry.');
      Object.assign(e, { voided: true, voidReason: reason, voidedBy: req.user.name, voidedAt: new Date().toISOString() });
      await db.commit();
      res.json({ item: e });
    });
    app.get('/api/admin/plantations/:id/ledger.csv', staff, (req, res) => {
      const p = plant(req.params.id);
      if (!p) return bad(res, 'Project not found.', 404);
      const per = period(req.query);
      if (per.error) return bad(res, per.error);
      const esc = (v) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
      const rows = D().ledger.filter((e) => e.plantationId === p.id && (!per.from || e.date >= per.from) && (!per.to || e.date <= per.to)).sort((a, b) => a.date.localeCompare(b.date));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${p.id}-ledger.csv"`);
      res.send('﻿' + [['id', 'date', 'type', 'category', 'amount_inr', 'eligible', 'description', 'reference', 'void', 'void_reason', 'entered_by'].join(','), ...rows.map((e) => [e.id, e.date, e.type, e.category, (e.amountPaise / 100).toFixed(2), e.type === 'expense' ? (e.eligible ? 'yes' : 'no') : '', e.description, e.reference, e.voided ? 'yes' : '', e.voidReason, e.createdByName].map(esc).join(','))].join('\n'));
    });

    // ===== milestones =====
    app.get('/api/admin/plantations/:id/milestones', staff, (req, res) => res.json({ items: D().milestones.filter((m) => m.plantationId === req.params.id).sort((a, b) => a.date.localeCompare(b.date)) }));
    const MS_STATUS = ['planned', 'in progress', 'done'];
    app.post('/api/admin/milestones', adminOnly, async (req, res) => {
      const b = req.body || {};
      if (!plant(b.plantationId)) return bad(res, 'Choose a plantation project.');
      if (!isDate(b.date)) return bad(res, 'Please give the milestone date.');
      const title = clean(b.title, 140);
      if (title.length < 3) return bad(res, 'Please give the milestone a title.');
      const m = { id: db.nextId('milestone', 'MS'), plantationId: b.plantationId, date: b.date, title, description: clean(b.description, 1000), status: MS_STATUS.includes(b.status) ? b.status : 'planned', published: !!b.published, publishedAt: b.published ? new Date().toISOString() : '', createdBy: req.user.name, createdAt: new Date().toISOString() };
      D().milestones.push(m);
      if (m.published) investorsOf(m.plantationId).forEach((u) => notifyUser({ userId: u.id }, `New update on ${plant(m.plantationId).name}: ${m.title} (${m.date})`));
      await db.commit();
      res.json({ item: m });
    });
    app.put('/api/admin/milestones/:id', adminOnly, async (req, res) => {
      const m = D().milestones.find((x) => x.id === req.params.id);
      if (!m) return bad(res, 'Milestone not found.', 404);
      const b = req.body || {};
      if (b.date !== undefined) { if (!isDate(b.date)) return bad(res, 'Please give the milestone date.'); m.date = b.date; }
      if (b.title !== undefined) { const t = clean(b.title, 140); if (t.length < 3) return bad(res, 'Please give the milestone a title.'); m.title = t; }
      if (b.description !== undefined) m.description = clean(b.description, 1000);
      if (b.status !== undefined && MS_STATUS.includes(b.status)) m.status = b.status;
      if (b.published !== undefined && !!b.published !== m.published) {
        m.published = !!b.published; m.publishedAt = m.published ? new Date().toISOString() : '';
        if (m.published) investorsOf(m.plantationId).forEach((u) => notifyUser({ userId: u.id }, `New update on ${plant(m.plantationId).name}: ${m.title} (${m.date})`));
      }
      await db.commit();
      res.json({ item: m });
    });
    app.delete('/api/admin/milestones/:id', adminOnly, async (req, res) => {
      const n = D().milestones.length;
      D().milestones = D().milestones.filter((x) => x.id !== req.params.id);
      if (n === D().milestones.length) return bad(res, 'Milestone not found.', 404);
      await db.commit();
      res.json({ ok: true });
    });

    // ===== investors =====
    app.get('/api/admin/plantations/:id/investors', staff, (req, res) => {
      if (!plant(req.params.id)) return bad(res, 'Project not found.', 404);
      res.json({ items: investorsOf(req.params.id).map((u) => { const x = myInvestment(u, req.params.id); return { userId: u.id, name: u.name, email: u.email, emailVerified: !!u.emailVerified, amountPaise: x.amountPaise || 0, units: x.units || '', since: x.since || '', addedAt: x.addedAt }; }) });
    });
    app.post('/api/admin/plantations/:id/investors', adminOnly, async (req, res) => {
      const p = plant(req.params.id);
      if (!p) return bad(res, 'Project not found.', 404);
      const b = req.body || {};
      const email = clean(b.email, 120).toLowerCase();
      const u = D().users.find((x) => x.email === email);
      if (!u) return bad(res, 'No account uses that email. Ask the investor to register first.', 404);
      if (['admin', 'sales'].includes(u.role)) return bad(res, 'Staff accounts cannot be added as investors.');
      // Access to financial information goes only to an address the person has proved they own.
      if (!u.emailVerified) return bad(res, 'That account has not confirmed its email address yet. Ask the investor to confirm it, then add them.');
      if (b.since && !isDate(b.since)) return bad(res, '"Investor since" must be a date.');
      const amountPaise = b.amount === undefined || b.amount === '' ? 0 : toPaise(b.amount);
      if (amountPaise === null) return bad(res, 'Amount must be a number of rupees.');
      u.investments ??= [];
      const cur = myInvestment(u, p.id);
      const rec = { plantationId: p.id, amountPaise, units: clean(b.units, 40), since: b.since || '', addedAt: cur?.addedAt || new Date().toISOString(), addedBy: req.user.name };
      u.investments = [...u.investments.filter((x) => x.plantationId !== p.id), rec];
      if (!cur) notifyUser({ userId: u.id }, `You can now follow ${p.name} in My investments.`);
      await db.commit();
      res.json({ ok: true });
    });
    app.delete('/api/admin/plantations/:id/investors/:userId', adminOnly, async (req, res) => {
      const u = D().users.find((x) => x.id === req.params.userId);
      if (!u || !myInvestment(u, req.params.id)) return bad(res, 'Not an investor in this project.', 404);
      u.investments = u.investments.filter((x) => x.plantationId !== req.params.id);
      await db.commit();
      res.json({ ok: true });
    });
    // Signed-in investors: read-only, and only for the projects they are linked to.
    app.get('/api/my/investments', auth(), (req, res) => {
      res.json({ items: (req.user.investments || []).map((x) => { const p = plant(x.plantationId); return p && { plantationId: p.id, name: p.name, slug: p.slug, city: p.city, state: p.state, plantationType: p.plantationType, stage: p.stage, share: p.share, progress: p.financials?.progress || 0, amountPaise: x.amountPaise || 0, units: x.units || '', since: x.since || '' }; }).filter(Boolean) });
    });
    app.get('/api/my/investments/:id', auth(), (req, res) => {
      const x = myInvestment(req.user, req.params.id);
      const p = x && plant(req.params.id);
      if (!p) return bad(res, 'Not found.', 404); // same answer whether the project exists or not
      const per = period(req.query);
      if (per.error) return bad(res, per.error);
      res.json({
        project: { id: p.id, name: p.name, slug: p.slug, areaName: p.areaName, city: p.city, state: p.state, plantationType: p.plantationType, stage: p.stage, duration: p.duration, harvestPeriod: p.harvestPeriod, share: p.share, parties: p.parties || {}, terms: { netProfitDef: p.terms?.netProfitDef || '', eligibleExpenses: p.terms?.eligibleExpenses || '', lossSharing: p.terms?.lossSharing || '', paymentFrequency: p.terms?.paymentFrequency || '' } },
        mine: { amountPaise: x.amountPaise || 0, units: x.units || '', since: x.since || '' },
        milestones: D().milestones.filter((m) => m.plantationId === p.id && m.published).sort((a, b) => a.date.localeCompare(b.date)).map(({ id, date, title, description, status }) => ({ id, date, title, description, status })),
        pnl: pnl(p, per.from, per.to),
        summary: summaryFigures(p),
      });
    });
  }

  return { register, slotProblem, availability, pnl, VISIT_ACTIVE, staffUsers, taskCounts: () => { const c = { overdue: 0, today: 0 }; D().tasks.map(taskView).forEach((t) => { if (t.due in c) c[t.due]++; }); return c; }, publicUser };
}
