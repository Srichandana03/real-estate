// Phase 2 (part 2): recommendations, local chatbot, digital agreements (sandbox acceptance) and
// payments (sandbox gateway). Nothing here talks to an outside provider.
//   - Agreements: click-to-accept records with a document hash. Labelled SANDBOX; not a legal
//     e-signature. Live signing stays disabled until a provider and lawyer-approved text are chosen.
//   - Payments: a built-in test gateway that moves no money. Any other PAYMENTS_PROVIDER value is
//     refused, so live payments cannot be switched on by accident.
import crypto from 'crypto';
import { localizeReply, normalizeQuery } from './chat-i18n.js';

const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
export function toPaise(v) {
  const s = String(v ?? '').replace(/[,\s₹]/g, '');
  if (!/^\d{1,11}(\.\d{1,2})?$/.test(s)) return null;
  const [r, p = ''] = s.split('.');
  return Number(r) * 100 + Number(p.padEnd(2, '0'));
}
const rupees = (p) => `Rs. ${(p / 100).toLocaleString('en-IN', { minimumFractionDigits: p % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

// ---------- site FAQs used by the chatbot (same wording as the website pages) ----------
export const FAQ = [
  { id: 'guarantee', k: ['guarantee', 'guaranteed', 'assured', 'fixed return', 'returns', 'risk'], q: 'Is the 50:50 share a guaranteed return?', a: 'No. It is a way of dividing whatever net profit the farm actually makes. If a season makes no profit, there is nothing to divide. Plantation projects carry risk; please read the risk disclosure.', link: '/disclaimer#risk' },
  { id: 'ratio', k: ['50:50', 'ratio', 'split', 'profit share', 'profit sharing', 'share'], q: 'Is every project 50:50?', a: 'No. The ratio is set project by project. Where a landowner also contributes standing crop, for instance, the ratio may differ. The project page always states it.', link: '/investment' },
  { id: 'eligible', k: ['eligible', 'expense', 'expenses', 'costs', 'deduct'], q: 'What counts as an eligible expense?', a: 'Only costs listed in the agreement — such as saplings, irrigation, labour, harvesting and transport. Each project page lists them.', link: '/investment' },
  { id: 'loss', k: ['loss', 'losses', 'shortfall', 'more than revenue'], q: 'What if expenses are more than revenue?', a: 'The agreement’s loss-sharing clause applies. Typically the shortfall is carried forward and set off against later revenue before profit is shared again.', link: '/investment' },
  { id: 'payout', k: ['payout', 'paid out', 'when are payments', 'payment frequency', 'distribution', 'when will i get'], q: 'When are payments made?', a: 'At the frequency in the agreement, usually once a year after the harvest accounts are closed and a project statement is issued.', link: '/investment' },
  { id: 'visit', k: ['visit', 'site visit', 'see the property', 'see the farm', 'inspection', 'book a visit', 'schedule'], q: 'How do I book a site visit?', a: 'Open any listing or project and press “Schedule site visit”. Pick a day and one of the open time slots; we call to confirm. Signed-in customers can cancel from My account.', link: '/buy' },
  { id: 'list', k: ['list my property', 'list your property', 'sell my', 'rent out', 'lease out', 'post property', 'owner'], q: 'How do I list my property?', a: 'Use “List your property”, add the details, photos and ownership documents. Documents stay private for our verification team. The listing goes live after an administrator approves it.', link: '/list-your-property' },
  { id: 'verify', k: ['verified', 'verification', 'documents', 'title', 'rera', 'genuine', 'legal'], q: 'Are the listings verified?', a: 'We check the documents an owner or developer provides before a listing goes live, and listings with checked documents carry a “Verified” badge. Please still verify title, approvals and dues independently before paying anything.', link: '/disclaimer' },
  { id: 'brochure', k: ['brochure', 'floor plan', 'pdf'], q: 'Can I get a brochure?', a: 'Yes. Open a project page and use “Download brochure”; enter your name and mobile number and the PDF downloads straight away.', link: '/projects' },
  { id: 'saved', k: ['save', 'saved', 'shortlist', 'compare', 'favourite', 'favorite'], q: 'Can I save or compare listings?', a: 'Tap the heart to save a listing and the compare button to compare up to three side by side. Sign in to keep them on your account across devices.', link: '/saved' },
  { id: 'contact', k: ['contact', 'phone', 'call', 'number', 'email', 'office', 'address', 'hours', 'timing', 'whatsapp'], q: 'How do I contact you?', a: null, link: '/contact' },
];
const CATS = [[/\b(apartment|apartments|flat|flats)\b/, 'Apartment'], [/\bvillas?\b/, 'Villa'], [/\b(house|houses|independent house|home)\b/, 'House'], [/\bplots?\b/, 'Plot'], [/\b(land|farm ?land|acres?|agricultural)\b/, 'Land'], [/\b(commercial|shop|shops|office|offices)\b/, 'Commercial']];
const money = (num, unit) => { const n = Number(String(num).replace(/,/g, '')); if (!Number.isFinite(n)) return null; const u = (unit || '').toLowerCase(); return Math.round(n * (/^(cr|crore|crores)$/.test(u) ? 1e7 : /^(l|lakh|lakhs|lac|lacs)$/.test(u) ? 1e5 : /^k$/.test(u) ? 1e3 : 1)); };

export function createPhase2b(h) {
  const { D, db, clean, bad, auth, staff, adminOnly, notify, notifyUser, tellCustomer, userFromReq, filterProps, publicProp, SITE_URL, PDFDocument, rateLimit } = h;
  const published = () => D().properties.filter((p) => p.approval === 'approved');

  // ================= recommendations =================
  // A listing scores points for each thing it shares with what the visitor has looked at, saved or
  // searched for. Every point has a plain reason, shown on the card.
  function recommend({ forId = '', saved = [], viewed = [], searches = [], limit = 6 }) {
    const all = published();
    const byId = (id) => all.find((p) => p.id === id);
    const anchors = [[byId(forId), 3], ...saved.map((id) => [byId(id), 2]), ...viewed.map((id) => [byId(id), 1])].filter(([p]) => p);
    const current = byId(forId);
    const exclude = new Set([forId, ...saved]);
    let pool = all.filter((p) => !exclude.has(p.id) && p.status === 'available');
    if (current) pool = pool.filter((p) => p.listingType === current.listingType);
    const scored = pool.map((c) => {
      let score = 0; const why = {};
      const add = (pts, reason) => { if (pts > 0) { score += pts; why[reason] = (why[reason] || 0) + pts; } };
      for (const [a, w] of anchors) {
        const src = a.id === forId ? 'this listing' : saved.includes(a.id) ? 'listings you saved' : 'listings you viewed';
        if (c.listingType === a.listingType) add(1 * w, `Same purpose as ${src}`);
        if (c.category === a.category) add(2 * w, `Same property type as ${src}`);
        if (c.city === a.city) add(2 * w, `Same city as ${src}`);
        if (c.areaName && c.areaName === a.areaName) add(1 * w, `Same area as ${src}`);
        if (a.price > 0 && c.price > 0) { const r = c.price / a.price; add((r >= 0.75 && r <= 1.33 ? 2 : r >= 0.5 && r <= 2 ? 1 : 0) * w, `Similar price to ${src}`); }
        if (a.bedrooms && c.bedrooms === a.bedrooms) add(1 * w, `Same number of bedrooms as ${src}`);
        const am = (a.amenities || []).filter((x) => (c.amenities || []).includes(x)).length;
        if (am >= 2) add(Math.min(am, 4) * 0.5 * w, `Shares amenities with ${src}`);
      }
      for (const s of searches) {
        let pts = 0;
        if (s.type && c.listingType === s.type) pts += 3;
        if (s.category && c.category === s.category) pts += 2;
        if (s.city && c.city === s.city) pts += 2;
        if ((s.minPrice || s.maxPrice) && (!s.minPrice || c.price >= s.minPrice) && (!s.maxPrice || c.price <= s.maxPrice)) pts += 2;
        if (s.beds && c.bedrooms >= s.beds) pts += 1;
        if (s.type && c.listingType !== s.type) pts = 0;
        add(pts, 'Matches your saved search');
      }
      const reasons = Object.entries(why).sort((x, y) => y[1] - x[1]).map(([r]) => r.replace(/ as (this listing|listings you saved|listings you viewed)$/, (m, g) => (g === 'this listing' ? '' : ` as ${g}`)).replace(/ to this listing$/, '')).slice(0, 3);
      return { p: c, score, reasons };
    });
    const basis = { anchors: anchors.length, searches: searches.length };
    let items = scored.filter((x) => x.score > 0).sort((a, b) => b.score - a.score || Number(b.p.featured) - Number(a.p.featured) || b.p.views - a.p.views);
    if (!items.length) items = pool.sort((a, b) => Number(b.featured) - Number(a.featured) || b.views - a.views).map((p) => ({ p, score: 0, reasons: [p.featured ? 'Featured listing' : 'Popular with visitors'] }));
    return { basis, items: items.slice(0, limit).map((x) => ({ ...publicProp(x.p), reasons: x.reasons, score: Math.round(x.score * 10) / 10 })) };
  }
  const idList = (v) => String(v || '').split(',').filter((x) => /^TV-\d{1,8}$/.test(x)).slice(0, 30);
  const searchFromUrl = (url) => { try { const u = new URL(url, 'http://x'); const q = Object.fromEntries(u.searchParams); const type = { '/buy': 'buy', '/rent': 'rent', '/lease-land': 'lease' }[u.pathname]; return { type, category: q.category, city: q.city, minPrice: Number(q.minPrice) || 0, maxPrice: Number(q.maxPrice) || 0, beds: Number(q.beds) || 0 }; } catch { return null; } };

  // ================= chatbot =================
  function chatReply(message) {
    const raw = clean(message, 300);
    const m = raw.toLowerCase();
    const s = D().settings;
    if (!m) return { kind: 'empty', reply: 'Ask me about properties, rentals, land, plantation projects or how things work here.', handoff: false };
    if (/^(hi|hello|hey|namaste|good (morning|afternoon|evening))\b/.test(m) && m.length < 30) return { kind: 'greet', reply: `Hello! I can find listings (for example “2 BHK for rent in Hyderabad under 40,000”) or answer questions about site visits, listing your property and plantation profit sharing. What are you looking for?`, suggestions: ['Villas for sale in Hyderabad', 'Land for lease', 'Is the 50:50 share guaranteed?'], handoff: false };
    // search criteria
    const q = {};
    if (/\b(rent|rental|renting|tenant|to let)\b/.test(m)) q.type = 'rent';
    else if (/\b(lease|leasing)\b/.test(m)) q.type = 'lease';
    else if (/\b(buy|buying|purchase|for sale|sale|sell)\b/.test(m)) q.type = 'buy';
    for (const [re, cat] of CATS) if (re.test(m)) { q.category = cat; break; }
    if (q.category === 'Land' && !q.type) q.type = /\blease\b/.test(m) ? 'lease' : undefined;
    const bhk = m.match(/(\d)\s*-?\s*(bhk|bed|bedroom)/); if (bhk) q.beds = bhk[1];
    const places = [...new Set(published().flatMap((p) => [p.city, p.areaName]).filter(Boolean))];
    const place = places.sort((a, b) => b.length - a.length).find((pl) => new RegExp(`\\b${pl.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(m));
    if (place) { if (D().properties.some((p) => p.city === place)) q.city = place; else q.q = place; }
    const between = m.match(/between\s*₹?\s*([\d.,]+)\s*(cr|crore|crores|l|lakh|lakhs|lac|k)?\s*(and|-|to)\s*₹?\s*([\d.,]+)\s*(cr|crore|crores|l|lakh|lakhs|lac|k)?/);
    const under = m.match(/(under|below|less than|upto|up to|max|within|budget)\s*(of\s*)?₹?\s*([\d.,]+)\s*(cr|crore|crores|l|lakh|lakhs|lac|k)?/);
    const over = m.match(/(above|over|more than|min|at least)\s*₹?\s*([\d.,]+)\s*(cr|crore|crores|l|lakh|lakhs|lac|k)?/);
    if (between) { q.minPrice = money(between[1], between[2] || between[5]); q.maxPrice = money(between[4], between[5]); } else { if (under) q.maxPrice = money(under[3], under[4]); if (over) q.minPrice = money(over[2], over[3]); }
    const wantsPlantation = /\b(plantation|plantations|mango|coffee|sandalwood|orchard|invest|investment)\b/.test(m);
    // FAQ match (by keyword hits)
    let best = null, bestScore = 0;
    for (const f of FAQ) { const sc = f.k.filter((k) => m.includes(k)).length + (m.includes(f.q.toLowerCase().slice(0, 20)) ? 2 : 0); if (sc > bestScore) { best = f; bestScore = sc; } }
    const hasCriteria = q.type || q.category || q.city || q.beds || q.minPrice || q.maxPrice || q.q;
    const looksLikeQuestion = /\?|^(how|what|when|is|are|can|do|does|why|who|where)\b/.test(m);
    if (best && (bestScore >= 2 || (bestScore >= 1 && (!hasCriteria || looksLikeQuestion)))) {
      const a = best.id === 'contact' ? `Call ${s.phone}, ${String(s.whatsapp || '').replace(/\D/g, '').length >= 8 ? 'WhatsApp us, ' : ''}or write to ${s.email}. Office: ${s.address}.${s.hours ? ` Hours: ${s.hours}.` : ''}` : best.a;
      return { kind: 'faq', reply: a, source: { type: 'faq', id: best.id, question: best.q }, link: best.link, handoff: false };
    }
    if (wantsPlantation && !q.category && !q.beds) {
      const pl = D().plantations.filter((p) => !q.city || p.city === q.city).slice(0, 3);
      return { kind: pl.length ? 'plantations' : 'plantationsNone', reply: pl.length ? `Here are plantation projects you can explore. Profit sharing depends on actual results and is never guaranteed.` : 'No plantation projects match that right now.', items: pl.map((p) => ({ id: p.id, title: p.name, url: `/plantation/${p.slug}`, sub: `${p.plantationType} · ${p.city} · ${p.share.investorPct}:${p.share.operatorPct} share` })), link: '/plantation', source: { type: 'listings' }, handoff: !pl.length };
    }
    if (hasCriteria) {
      const type = q.type || (q.category === 'Land' ? 'lease' : 'buy');
      const found = filterProps({ ...q, type, sort: 'featured' }, published());
      const path = { buy: '/buy', rent: '/rent', lease: '/lease-land' }[type];
      const params = new URLSearchParams(Object.entries({ category: q.category, city: q.city, beds: q.beds, minPrice: q.minPrice, maxPrice: q.maxPrice, q: q.q }).filter(([, v]) => v)).toString();
      const n = found.length;
      const noun = q.category === 'Land' ? 'land' : q.category === 'Commercial' ? `commercial ${n === 1 ? 'property' : 'properties'}` : q.category ? `${q.category.toLowerCase()}${n === 1 ? '' : 's'}` : n === 1 ? 'listing' : 'listings';
      const words = [q.beds && `${q.beds}+ bedroom`, noun, { buy: 'for sale', rent: 'for rent', lease: 'for lease' }[type], (q.city || q.q) && `in ${q.city || q.q}`, q.maxPrice && `up to ₹${q.maxPrice.toLocaleString('en-IN')}`, q.minPrice && `from ₹${q.minPrice.toLocaleString('en-IN')}`].filter(Boolean).join(' ');
      if (!found.length) return { kind: 'none', count: 0, reply: `I couldn't find any published ${words} right now. I can pass your requirement to our team so they can look for you.`, link: `${path}${params ? `?${params}` : ''}`, source: { type: 'listings', criteria: { ...q, type } }, handoff: true };
      return { kind: 'found', count: found.length, reply: `I found ${found.length} published ${words}. Here ${found.length === 1 ? 'it is' : `are the top ${Math.min(3, found.length)}`}:`, items: found.slice(0, 3).map((p) => ({ id: p.id, title: p.title, url: `/property/${p.slug}`, sub: `${p.areaName}, ${p.city} · ₹${p.price.toLocaleString('en-IN')}${p.listingType === 'rent' ? ' / month' : p.listingType === 'lease' ? ` ${p.priceUnit || 'per year'}` : ''}` })), link: `${path}${params ? `?${params}` : ''}`, linkLabel: `See all ${found.length}`, source: { type: 'listings', criteria: { ...q, type } }, handoff: false };
    }
    return { kind: 'fallback', reply: 'Sorry, I can only answer from our listings and the questions on this site, and I don’t have an answer for that. Leave your name and number and our team will get back to you.', handoff: true };
  }

  // ================= agreements =================
  const SIGNING = (process.env.AGREEMENT_SIGNING || 'sandbox').toLowerCase();
  const AG_KINDS = ['plantation', 'lease', 'rental', 'sale', 'project', 'other'];
  const PLACEHOLDERS = ['party_name', 'party_email', 'party_phone', 'project_name', 'property_title', 'amount', 'date', 'company_name'];
  const render = (body, vars) => body.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (all, k) => (vars[k] !== undefined && vars[k] !== '' ? String(vars[k]) : all));
  const missing = (text) => [...new Set([...text.matchAll(/\{\{\s*([a-z_]+)\s*\}\}/g)].map((x) => x[1]))];
  const agView = (a, forParty = false) => {
    const o = { ...a };
    if (forParty) { delete o.events; delete o.createdBy; o.events = a.events.filter((e) => ['sent', 'viewed', 'accepted', 'declined', 'countersigned', 'voided'].includes(e.type)).map(({ at, type }) => ({ at, type })); }
    return o;
  };
  const event = (a, type, req, extra = {}) => a.events.push({ at: new Date().toISOString(), type, by: req.user?.name || '', ip: req.ip, ...extra });
  // A customer only ever sees agreements that were actually sent to them (not drafts, nor drafts voided before sending).
  const sentTo = (a, u) => a.userId === u.id && !!a.sentAt;
  const mineAg = (req) => D().agreements.find((x) => x.id === req.params.id && sentTo(x, req.user));

  function agreementPdf(res, a) {
    const s = D().settings;
    const doc = new PDFDocument({ size: 'A4', margin: 56 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${a.id}.pdf"`);
    doc.pipe(res);
    if (a.mode === 'sandbox') { doc.save(); doc.rotate(-35, { origin: [300, 420] }).fontSize(46).fillColor('#cc3333').opacity(0.15).text('SANDBOX — NOT A SIGNED AGREEMENT', 40, 400, { width: 600, align: 'center' }); doc.restore(); doc.opacity(1); }
    doc.fillColor('#12372A').fontSize(10).text(s.siteName).moveDown(0.5).fontSize(20).fillColor('#111').text(a.title).moveDown(0.3).fontSize(9).fillColor('#666').text(`Agreement ${a.id} · ${a.kind} · document SHA-256 ${a.bodyHash}`);
    doc.moveDown().fontSize(11).fillColor('#111').text(a.body, { lineGap: 3 });
    doc.addPage().fontSize(14).fillColor('#12372A').text('Acceptance record').moveDown(0.5).fontSize(10).fillColor('#111');
    const rows = [['Status', a.status], ['Party', `${a.partyName} <${a.partyEmail}>`], ['Sent', a.sentAt || '—'], ['Accepted', a.acceptance ? `${a.acceptance.at} by typed name "${a.acceptance.typedName}" from IP ${a.acceptance.ip}` : '—'], ['Document hash at acceptance', a.acceptance?.hash || '—'], ['Countersigned', a.countersignedAt ? `${a.countersignedAt} by ${a.countersignedBy}` : '—'], ['Signing mode', a.mode === 'sandbox' ? 'Sandbox click-to-accept (no e-signature provider; not legally binding)' : a.mode]];
    rows.forEach(([k, v]) => doc.fillColor('#666').text(k).fillColor('#111').text(String(v)).moveDown(0.4));
    doc.end();
  }

  // ================= payments (sandbox gateway) =================
  const PROVIDER = (process.env.PAYMENTS_PROVIDER || 'sandbox').toLowerCase();
  const SANDBOX_SECRET = process.env.PAYMENTS_SANDBOX_SECRET || sha256(`sandbox:${process.env.JWT_SECRET || ''}:${Date.now()}`);
  const signEvent = (body) => crypto.createHmac('sha256', SANDBOX_SECRET).update(body).digest('hex');
  const sessions = new Map(); // sessionId -> { paymentId, exp }
  const mineP = (req) => D().payments.find((x) => x.id === req.params.id && x.userId === req.user.id);
  // Processes a gateway event. Idempotent: the same event id is applied once; amounts must match.
  function applyPaymentEvent(evt) {
    const p = D().payments.find((x) => x.id === evt.paymentId);
    if (!p) return { error: 'unknown payment', code: 404 };
    if ((p.events || []).some((e) => e.eventId === evt.id)) return { ok: true, duplicate: true, item: p };
    if (evt.amountPaise !== p.amountPaise || evt.currency !== 'INR') return { error: 'amount mismatch', code: 400 };
    if (p.status === 'paid') return { ok: true, alreadyPaid: true, item: p };
    p.events.push({ at: new Date().toISOString(), type: evt.type, eventId: evt.id, providerRef: evt.providerRef });
    if (evt.type === 'payment.captured') {
      p.status = 'paid'; p.paidAt = new Date().toISOString(); p.providerRef = evt.providerRef;
      const yr = p.paidAt.slice(0, 4);
      D().counters[`receipt${yr}`] = (D().counters[`receipt${yr}`] || 0) + 1;
      p.receiptNo = `RCPT-${yr}-${String(D().counters[`receipt${yr}`]).padStart(5, '0')}`;
      notify(`Sandbox payment ${p.id} received from ${p.partyName}: ${rupees(p.amountPaise)} (${p.purpose})`, '/admin?tab=agreements');
      notifyUser({ userId: p.userId }, `Payment ${p.id} for "${p.purpose}" is complete (sandbox — no money moved). Receipt ${p.receiptNo}.`, '/account/agreements');
    } else if (evt.type === 'payment.failed') { p.status = 'failed'; p.failureReason = evt.reason || 'Declined'; }
    return { ok: true, item: p };
  }

  function register(app) {
    const chatLimiter = rateLimit({ windowMs: 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many messages. Please wait a minute.' } });

    // ----- recommendations -----
    app.get('/api/recommendations', (req, res) => {
      const u = userFromReq(req);
      const saved = u ? (u.saved || []) : idList(req.query.saved);
      const searches = (u ? (u.savedSearches || []).map((x) => searchFromUrl(x.url)) : []).filter(Boolean);
      res.json(recommend({ forId: idList(req.query.for)[0] || '', saved, viewed: idList(req.query.viewed), searches, limit: Math.min(Number(req.query.limit) || 6, 12) }));
    });

    // ----- chatbot -----
    app.get('/api/chat/faq', (req, res) => res.json({ items: FAQ.map(({ id, q }) => ({ id, q })) }));
    app.post('/api/chat', chatLimiter, (req, res) => {
      // Hindi/Telugu words are mapped onto the English vocabulary the rules understand, and the reply
      // is rebuilt in the visitor's language from its type (server/chat-i18n.js). Still rule-based.
      const lang = ['hi', 'te'].includes(req.body?.lang) ? req.body.lang : 'en';
      const r = chatReply(normalizeQuery(req.body?.message));
      res.json({ ...localizeReply(r, lang, D().settings), lang, engine: 'local' });
    });

    // ----- agreement templates -----
    app.get('/api/admin/agreement-templates', staff, (req, res) => res.json({ items: D().templates, placeholders: PLACEHOLDERS, signing: SIGNING }));
    app.post('/api/admin/agreement-templates', adminOnly, async (req, res) => {
      const b = req.body || {};
      const title = clean(b.title, 140), body = String(b.body || '').replace(/\r/g, '').slice(0, 40000).replace(/<[^>]*>/g, '');
      if (title.length < 3 || body.trim().length < 20) return bad(res, 'A template needs a title and body text (at least 20 characters).');
      const unknown = missing(body).filter((k) => !PLACEHOLDERS.includes(k));
      const t = { id: db.nextId('template', 'AT'), title, kind: AG_KINDS.includes(b.kind) ? b.kind : 'other', body, customFields: unknown, version: 1, createdBy: req.user.name, createdAt: new Date().toISOString() };
      D().templates.unshift(t);
      await db.commit();
      res.json({ item: t });
    });

    // ----- agreements (admin) -----
    app.get('/api/admin/agreements', staff, (req, res) => res.json({ items: D().agreements, signing: SIGNING }));
    app.post('/api/admin/agreements', adminOnly, async (req, res) => {
      const b = req.body || {};
      const t = D().templates.find((x) => x.id === b.templateId);
      if (!t) return bad(res, 'Choose a template.');
      const u = D().users.find((x) => x.email === clean(b.email, 120).toLowerCase());
      if (!u || ['admin', 'sales'].includes(u.role)) return bad(res, 'No customer account uses that email.', 404);
      if (!u.emailVerified) return bad(res, 'That account has not confirmed its email address yet.');
      const pl = b.plantationId ? D().plantations.find((x) => x.id === b.plantationId) : null;
      const pr = b.propertyId ? D().properties.find((x) => x.id === b.propertyId) : null;
      const amountPaise = b.amount ? toPaise(b.amount) : 0;
      if (b.amount && amountPaise === null) return bad(res, 'Amount must be a number of rupees.');
      const fields = {}; for (const k of t.customFields) fields[k] = clean(b.fields?.[k], 300);
      const vars = { party_name: u.name, party_email: u.email, party_phone: u.phone || '', project_name: pl?.name || '', property_title: pr?.title || '', amount: amountPaise ? rupees(amountPaise) : '', date: new Date().toISOString().slice(0, 10), company_name: D().settings.siteName, ...fields };
      const body = render(t.body, vars);
      const gaps = missing(body);
      if (gaps.length) return bad(res, `Fill in: ${gaps.join(', ')}.`);
      const a = { id: db.nextId('agreement', 'AG'), templateId: t.id, templateVersion: t.version, title: clean(b.title, 140) || t.title, kind: t.kind, userId: u.id, partyName: u.name, partyEmail: u.email, plantationId: pl?.id || '', propertyId: pr?.id || '', amountPaise, body, bodyHash: sha256(body), status: 'draft', mode: SIGNING === 'sandbox' ? 'sandbox' : SIGNING, events: [], createdBy: req.user.name, createdAt: new Date().toISOString() };
      event(a, 'created', req);
      D().agreements.unshift(a);
      await db.commit();
      res.json({ item: a });
    });
    app.post('/api/admin/agreements/:id/:action', adminOnly, async (req, res) => {
      const a = D().agreements.find((x) => x.id === req.params.id);
      if (!a) return bad(res, 'Agreement not found.', 404);
      const act = req.params.action;
      if (act === 'send') {
        if (a.status !== 'draft') return bad(res, `Only drafts can be sent (this one is ${a.status}).`, 409);
        if (SIGNING !== 'sandbox') return bad(res, 'Live signing is not set up. Only AGREEMENT_SIGNING=sandbox is available.', 409);
        a.status = 'sent'; a.sentAt = new Date().toISOString(); event(a, 'sent', req);
        tellCustomer({ userId: a.userId, email: a.partyEmail, name: a.partyName }, 'An agreement is ready for you', `"${a.title}" (${a.id}) is ready to review in My account → Agreements. This is a sandbox (test) agreement.`, '/account/agreements');
      } else if (act === 'countersign') {
        if (a.status !== 'accepted') return bad(res, 'The party has to accept it first.', 409);
        if (sha256(a.body) !== a.bodyHash || a.acceptance?.hash !== a.bodyHash) return bad(res, 'The document no longer matches what was accepted.', 409);
        a.status = 'countersigned'; a.countersignedAt = new Date().toISOString(); a.countersignedBy = req.user.name; event(a, 'countersigned', req);
        notifyUser({ userId: a.userId }, `Agreement ${a.id} has been countersigned (sandbox). You can download the PDF from My account.`, '/account/agreements');
      } else if (act === 'void') {
        if (['countersigned', 'voided'].includes(a.status)) return bad(res, `A ${a.status} agreement cannot be voided here.`, 409);
        const reason = clean(req.body?.reason, 200); if (reason.length < 3) return bad(res, 'Please give a reason.');
        a.status = 'voided'; a.voidReason = reason; event(a, 'voided', req, { reason });
      } else return bad(res, 'Unknown action.', 404);
      await db.commit();
      res.json({ item: a });
    });

    // ----- agreements (party) -----
    app.get('/api/my/agreements', auth(), (req, res) => res.json({ items: D().agreements.filter((a) => sentTo(a, req.user)).map((a) => { const { body, ...rest } = agView(a, true); return rest; }) }));
    app.get('/api/my/agreements/:id', auth(), async (req, res) => {
      const a = mineAg(req); if (!a) return bad(res, 'Not found.', 404);
      if (a.status === 'sent' && !a.events.some((e) => e.type === 'viewed')) { event(a, 'viewed', req); await db.commit(); }
      res.json({ item: agView(a, true), signing: a.mode });
    });
    app.post('/api/my/agreements/:id/accept', auth(), async (req, res) => {
      const a = mineAg(req); if (!a) return bad(res, 'Not found.', 404);
      if (a.status !== 'sent') return bad(res, `This agreement is ${a.status}.`, 409);
      const typed = clean(req.body?.typedName, 120);
      if (!req.body?.agree) return bad(res, 'Please tick the box to confirm you have read and accept the agreement.');
      if (typed.toLowerCase().replace(/\s+/g, ' ') !== a.partyName.toLowerCase().replace(/\s+/g, ' ')) return bad(res, `Type your full name exactly as "${a.partyName}" to accept.`);
      if (req.body?.hash !== a.bodyHash || sha256(a.body) !== a.bodyHash) return bad(res, 'The agreement changed since you opened it. Please reload and read it again.', 409);
      a.status = 'accepted'; a.acceptedAt = new Date().toISOString();
      a.acceptance = { typedName: typed, at: a.acceptedAt, ip: req.ip, userAgent: clean(req.headers['user-agent'], 200), hash: a.bodyHash };
      event(a, 'accepted', req);
      notify(`Agreement ${a.id} accepted by ${a.partyName} (sandbox) — ready to countersign`, '/admin?tab=agreements');
      await db.commit();
      res.json({ item: agView(a, true) });
    });
    app.post('/api/my/agreements/:id/decline', auth(), async (req, res) => {
      const a = mineAg(req); if (!a) return bad(res, 'Not found.', 404);
      if (a.status !== 'sent') return bad(res, `This agreement is ${a.status}.`, 409);
      a.status = 'declined'; a.declineReason = clean(req.body?.reason, 300); event(a, 'declined', req);
      notify(`Agreement ${a.id} declined by ${a.partyName}${a.declineReason ? `: ${a.declineReason}` : ''}`, '/admin?tab=agreements');
      await db.commit();
      res.json({ item: agView(a, true) });
    });
    app.get('/api/agreements/:id/pdf', auth(), (req, res) => {
      const a = D().agreements.find((x) => x.id === req.params.id);
      const staffUser = ['admin', 'sales'].includes(req.user.role);
      if (!a || (!staffUser && !sentTo(a, req.user))) return bad(res, 'Not found.', 404);
      agreementPdf(res, a);
    });

    // ----- payments -----
    app.get('/api/admin/payments', staff, (req, res) => res.json({ items: D().payments, provider: PROVIDER }));
    app.post('/api/admin/payments', adminOnly, async (req, res) => {
      if (PROVIDER !== 'sandbox') return bad(res, 'Live payments are disabled. Only the sandbox provider is available.', 409);
      const b = req.body || {};
      const u = D().users.find((x) => x.email === clean(b.email, 120).toLowerCase());
      if (!u || ['admin', 'sales'].includes(u.role)) return bad(res, 'No customer account uses that email.', 404);
      const amountPaise = toPaise(b.amount);
      if (!amountPaise || amountPaise < 100) return bad(res, 'Amount must be at least ₹1.');
      const purpose = clean(b.purpose, 140); if (purpose.length < 3) return bad(res, 'Please describe what the payment is for.');
      const ag = b.agreementId ? D().agreements.find((x) => x.id === b.agreementId && x.userId === u.id) : null;
      if (b.agreementId && !ag) return bad(res, 'That agreement does not belong to this customer.');
      if (b.dueDate && !isDate(b.dueDate)) return bad(res, 'Due date must be a date.');
      const p = { id: db.nextId('payment', 'PAY'), userId: u.id, partyName: u.name, partyEmail: u.email, purpose, amountPaise, currency: 'INR', agreementId: ag?.id || '', dueDate: b.dueDate || '', status: 'created', provider: 'sandbox', events: [], createdBy: req.user.name, createdAt: new Date().toISOString() };
      D().payments.unshift(p);
      notifyUser({ userId: u.id }, `Payment request ${p.id}: ${rupees(amountPaise)} for "${purpose}" (sandbox — no real money).`, '/account/agreements');
      await db.commit();
      res.json({ item: p });
    });
    app.post('/api/admin/payments/:id/cancel', adminOnly, async (req, res) => {
      const p = D().payments.find((x) => x.id === req.params.id);
      if (!p) return bad(res, 'Not found.', 404);
      if (p.status === 'paid') return bad(res, 'A paid request cannot be cancelled (refunds are not set up).', 409);
      p.status = 'cancelled'; p.events.push({ at: new Date().toISOString(), type: 'cancelled', by: req.user.name });
      await db.commit();
      res.json({ item: p });
    });
    app.get('/api/my/payments', auth(), (req, res) => res.json({ items: D().payments.filter((p) => p.userId === req.user.id).map(({ events, createdBy, ...p }) => p), provider: PROVIDER }));
    // Starts a sandbox checkout. A real gateway would return its hosted checkout URL here.
    app.post('/api/my/payments/:id/checkout', auth(), (req, res) => {
      const p = mineP(req); if (!p) return bad(res, 'Not found.', 404);
      if (PROVIDER !== 'sandbox') return bad(res, 'Live payments are disabled.', 409);
      if (!['created', 'failed'].includes(p.status)) return bad(res, `This payment is ${p.status}.`, 409);
      const sid = `sbx_${crypto.randomBytes(12).toString('hex')}`;
      sessions.set(sid, { paymentId: p.id, userId: req.user.id, exp: Date.now() + 15 * 60 * 1000 });
      res.json({ session: sid, url: `/pay/sandbox/${sid}`, amountPaise: p.amountPaise, purpose: p.purpose, mode: 'sandbox' });
    });
    app.get('/api/payments/sandbox/:sid', auth(), (req, res) => {
      const s = sessions.get(req.params.sid);
      if (!s || s.userId !== req.user.id || s.exp < Date.now()) return bad(res, 'This test checkout has expired. Start again from My account.', 404);
      const p = D().payments.find((x) => x.id === s.paymentId);
      res.json({ payment: { id: p.id, purpose: p.purpose, amountPaise: p.amountPaise, status: p.status }, mode: 'sandbox' });
    });
    // The test gateway's "customer pressed pay" step. It produces a signed event and feeds it to the
    // same webhook handler a real provider would call.
    app.post('/api/payments/sandbox/:sid/complete', auth(), async (req, res) => {
      const s = sessions.get(req.params.sid);
      if (!s || s.userId !== req.user.id || s.exp < Date.now()) return bad(res, 'This test checkout has expired.', 404);
      sessions.delete(req.params.sid);
      const p = D().payments.find((x) => x.id === s.paymentId);
      const outcome = req.body?.outcome === 'fail' ? 'payment.failed' : 'payment.captured';
      const evt = { id: `evt_${crypto.randomBytes(8).toString('hex')}`, type: outcome, paymentId: p.id, amountPaise: p.amountPaise, currency: 'INR', providerRef: `sbxpay_${crypto.randomBytes(6).toString('hex')}`, reason: outcome === 'payment.failed' ? 'Test card declined' : '' };
      const body = JSON.stringify(evt);
      const r = applyPaymentEvent(JSON.parse(body));
      if (r.error) return bad(res, r.error, r.code);
      await db.commit();
      // The signed event is returned so the webhook path (signature check + idempotency) can be exercised
      // with a genuine event; replaying it changes nothing.
      res.json({ item: { id: p.id, status: p.status, receiptNo: p.receiptNo || '' }, signature: signEvent(body), event: evt });
    });
    // Webhook endpoint (sandbox signature). Kept separate so the signature check and idempotency can
    // be exercised exactly as with a real provider.
    app.post('/api/payments/webhook/sandbox', async (req, res) => {
      const body = JSON.stringify(req.body || {});
      const sig = String(req.headers['x-sandbox-signature'] || '');
      const good = signEvent(body);
      if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return bad(res, 'Bad signature.', 401);
      const r = applyPaymentEvent(req.body);
      if (r.error) return bad(res, r.error, r.code);
      await db.commit();
      res.json({ ok: true, duplicate: !!r.duplicate, status: r.item.status });
    });
    app.get('/api/payments/:id/receipt', auth(), (req, res) => {
      const p = D().payments.find((x) => x.id === req.params.id);
      if (!p || (p.userId !== req.user.id && !['admin', 'sales'].includes(req.user.role)) || p.status !== 'paid') return bad(res, 'No receipt available.', 404);
      const s = D().settings;
      const doc = new PDFDocument({ size: 'A5', margin: 40 });
      res.setHeader('Content-Type', 'application/pdf'); res.setHeader('Content-Disposition', `attachment; filename="${p.receiptNo}.pdf"`);
      doc.pipe(res);
      doc.fontSize(9).fillColor('#cc3333').text('SANDBOX RECEIPT — TEST ONLY. NO MONEY WAS RECEIVED.', { align: 'center' }).moveDown();
      doc.fillColor('#111').fontSize(16).text(s.siteName).fontSize(12).text(`Receipt ${p.receiptNo}`).moveDown();
      [['Received from', `${p.partyName} <${p.partyEmail}>`], ['For', p.purpose], ['Amount', rupees(p.amountPaise)], ['Paid on', p.paidAt], ['Payment reference', `${p.id} / ${p.providerRef}`], ['Agreement', p.agreementId || '—']].forEach(([k, v]) => doc.fontSize(9).fillColor('#666').text(k).fontSize(11).fillColor('#111').text(v).moveDown(0.4));
      doc.end();
    });
  }
  return { register, recommend, chatReply, applyPaymentEvent, PROVIDER, SIGNING };
}
