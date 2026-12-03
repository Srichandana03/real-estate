import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import PDFDocument from 'pdfkit';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { db, DATA_DIR, StorageError, autoSnapshot } from './store.js';
import { INSTANCE_ID, isRetiredDefault, writePidFile } from './backend.js';
import { createCaptcha } from './captcha.js';
import { createPhase2 } from './phase2.js';
import { createPhase2b } from './phase2b.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 5000;
const SITE_URL = (process.env.SITE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const DIST = path.join(__dirname, '..', 'client', 'dist');
const UP_PUBLIC = path.join(__dirname, 'uploads', 'public');
const UP_PRIVATE = path.join(__dirname, 'uploads', 'private');
[UP_PUBLIC, UP_PRIVATE].forEach((d) => fs.mkdirSync(d, { recursive: true }));

// JWT secret, in order of preference:
// 1. JWT_SECRET from the environment (recommended for any hosted site);
// 2. with PostgreSQL and no JWT_SECRET: derived from DATABASE_URL, so it stays the same across restarts
//    on hosts whose disk is wiped on every restart (a file there would change and sign everyone out);
// 3. file storage: generated once and kept on disk (server/data is git-ignored).
const secretFile = path.join(DATA_DIR, '.jwt-secret');
let JWT_SECRET = process.env.JWT_SECRET || '';
if (!JWT_SECRET && process.env.DATABASE_URL) {
  JWT_SECRET = crypto.createHmac('sha256', process.env.DATABASE_URL).update('terravana-session-signing-v1').digest('hex');
  console.warn('  JWT_SECRET is not set: sign-in sessions use a key derived from DATABASE_URL. Set JWT_SECRET to choose your own.');
}
if (!JWT_SECRET) {
  if (!fs.existsSync(secretFile)) fs.writeFileSync(secretFile, crypto.randomBytes(48).toString('hex'), { mode: 0o600 });
  JWT_SECRET = fs.readFileSync(secretFile, 'utf8');
}

const app = express();
app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'script-src': ["'self'", "'unsafe-inline'", 'https://www.googletagmanager.com', 'https://connect.facebook.net', 'https://www.google-analytics.com', 'https://maps.googleapis.com', 'https://maps.gstatic.com'],
      'img-src': ["'self'", 'data:', 'blob:', 'https:'],
      'frame-src': ["'self'", 'https://www.google.com', 'https://maps.google.com', 'https://www.youtube.com', 'https://www.youtube-nocookie.com'],
      'connect-src': ["'self'", 'https://www.google-analytics.com', 'https://*.google-analytics.com', 'https://www.facebook.com', 'https://www.googletagmanager.com', 'https://maps.googleapis.com'],
      'upgrade-insecure-requests': null,
    },
  },
  crossOriginEmbedderPolicy: false,
}));
app.use(compression());
app.use(express.json({ limit: '200kb' }));

// ---------- helpers ----------
const D = () => db.data;
const clean = (v, max = 500) => String(v ?? '').replace(/<[^>]*>/g, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F<>]/g, '').trim().slice(0, max);
const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
const isPhone = (s) => /^\+?[0-9][0-9\s-]{8,15}$/.test(s);
const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 80);
const bad = (res, msg, code = 400, extra = {}) => res.status(code).json({ error: msg, ...extra });
const toSqft = (p) => (p.areaUnit === 'acres' ? p.area * 43560 : p.areaUnit === 'sq yd' ? p.area * 9 : p.area) || 0;
const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const maskEmail = (e) => String(e || '').replace(/^(.)[^@]*(@.*)$/, '$1***$2');

app.get('/api/health', (req, res) => res.json({ ok: true, instance: INSTANCE_ID, storage: db.isPg ? 'postgresql' : 'file' }));

const formLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests. Please try again in a few minutes.' } });
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 15, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many sign-in attempts. Please wait 15 minutes.' } });
// Email links and password changes have their own allowance, so signing in does not use it up.
const accountLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Please wait 15 minutes.' } });
const captchaLimiter = rateLimit({ windowMs: 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests. Please wait a minute.' } });
app.use('/api', rateLimit({ windowMs: 60 * 1000, max: 400, standardHeaders: true, legacyHeaders: false }));
// Private answers (admin, account, sign-in) are never stored by the browser, so pressing Back after
// signing out cannot show them from the cache.
app.use(['/api/admin', '/api/my', '/api/auth'], (req, res, next) => { res.setHeader('Cache-Control', 'private, no-store'); next(); });

// ---------- one change at a time ----------
// Requests that change data run one after another. Each one changes the in-memory data and then
// commits it; if the commit fails the store undoes the change, so one request's failure can never
// undo or expose another request's work.
let lockTail = Promise.resolve();
function acquire() {
  let release;
  const mine = new Promise((r) => { release = r; });
  const ready = lockTail.then(() => release);
  lockTail = lockTail.then(() => mine);
  return ready;
}
const writeLock = async (req, res, next) => {
  const release = await acquire();
  let done = false;
  const free = () => { if (!done) { done = true; release(); } };
  res.on('finish', free); res.on('close', free);
  next();
};
const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
// Multipart routes take the lock themselves, after the upload has been received and checked.
app.use('/api', (req, res, next) => (MUTATING.has(req.method) && !req.is('multipart/form-data') ? writeLock(req, res, next) : next()));

// Spam trap: bots fill the hidden "website" field; humans never see it.
const botCheck = (req, res, next) => (req.body?.website ? res.json({ ok: true }) : next());

// ---------- CAPTCHA (server-side, single use, expiring) ----------
const captcha = createCaptcha();
// Returns an error message, or '' when the answer is right. Signed-in users are not asked.
function captchaFail(req) {
  if (process.env.CAPTCHA === 'off' || userFromReq(req)) return '';
  return captcha.verify(req.body?.captchaToken, req.body?.captchaAnswer);
}
app.get('/api/captcha', captchaLimiter, (req, res) => { res.setHeader('Cache-Control', 'no-store'); res.json(captcha.issue()); });

// ---------- sign-in tokens ----------
// The token carries the account's tokenVersion; changing or resetting the password bumps it,
// which signs out every older session.
function userFromReq(req) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return null;
  try {
    const { id, v } = jwt.verify(h.slice(7), JWT_SECRET);
    const u = D().users.find((x) => x.id === id);
    return u && (v ?? 0) === (u.tokenVersion ?? 0) ? u : null;
  } catch { return null; }
}
// allowPasswordChange: the few routes an account that must change its password may still use.
const authWith = ({ roles = [], allowPasswordChange = false } = {}) => (req, res, next) => {
  const u = userFromReq(req);
  if (!u) return bad(res, 'Please sign in.', 401);
  if (u.mustChangePassword && !allowPasswordChange) return bad(res, 'Please choose a new password before continuing.', 403, { code: 'PASSWORD_CHANGE_REQUIRED' });
  if (roles.length && !roles.includes(u.role)) return bad(res, 'You do not have permission to do this.', 403);
  req.user = u; next();
};
const auth = (...roles) => authWith({ roles });
const staff = auth('admin', 'sales');
const adminOnly = auth('admin');
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, emailVerified: !!u.emailVerified, mustChangePassword: !!u.mustChangePassword });
const sign = (u) => jwt.sign({ id: u.id, v: u.tokenVersion ?? 0 }, JWT_SECRET, { expiresIn: '7d' });

function passwordProblem(pw, u) {
  pw = String(pw || '');
  const min = ['admin', 'sales'].includes(u?.role) ? 10 : 8;
  if (pw.length < min) return `Password must be at least ${min} characters.`;
  if (pw.length > 200) return 'Password is too long.';
  if (isRetiredDefault(pw)) return 'That password was published as a default and cannot be used. Please choose another.';
  if (u?.email && pw.toLowerCase() === u.email.toLowerCase()) return 'Password must not be your email address.';
  return '';
}

// ---------- notifications ----------
let mailer = null;
if (process.env.SMTP_HOST) {
  const nodemailer = (await import('nodemailer')).default;
  mailer = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587), secure: process.env.SMTP_SECURE === 'true', auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined });
}
async function sendMail(to, subject, text) {
  if (!to) return;
  if (!mailer) {
    // Addresses are masked and bodies are not printed, because bodies can contain one-time links.
    // For local testing only, MAIL_DEV_LOG=true prints the full message.
    console.log(`[email not configured] To: ${maskEmail(to)} | ${subject}`);
    if (process.env.MAIL_DEV_LOG === 'true') console.log(`----- email body (MAIL_DEV_LOG) -----\n${text}\n-------------------------------------`);
    return;
  }
  try { await mailer.sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text }); } catch (e) { console.error(`Email to ${maskEmail(to)} failed:`, e.message); }
}
// WhatsApp Business (Meta Cloud API) and SMS (Twilio). Both stay silent until their keys are in .env.
const intl = (p) => { const d = String(p || '').replace(/\D/g, ''); return d.length === 10 ? `91${d}` : d; };
async function sendWhatsApp(to, text) {
  const { WHATSAPP_TOKEN: tok, WHATSAPP_PHONE_ID: pid, WHATSAPP_TEMPLATE: tpl } = process.env;
  if (!tok || !pid || !intl(to)) return;
  // Free-text messages are only delivered within 24 hours of the person's last message to you.
  // For first-contact messages Meta requires an approved template: set WHATSAPP_TEMPLATE to its name
  // (a template with one body variable, which receives the message text).
  const body = tpl
    ? { messaging_product: 'whatsapp', to: intl(to), type: 'template', template: { name: tpl, language: { code: process.env.WHATSAPP_TEMPLATE_LANG || 'en' }, components: [{ type: 'body', parameters: [{ type: 'text', text: text.replace(/\s+/g, ' ').slice(0, 900) }] }] } }
    : { messaging_product: 'whatsapp', to: intl(to), type: 'text', text: { body: text.slice(0, 3500) } };
  try {
    const r = await fetch(`https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || 'v21.0'}/${pid}/messages`, { method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) console.error('WhatsApp send failed:', r.status, (await r.text()).slice(0, 300));
  } catch (e) { console.error('WhatsApp send failed:', e.message); }
}
async function sendSMS(to, text) {
  const { TWILIO_SID: sid, TWILIO_TOKEN: tok, TWILIO_FROM: from } = process.env;
  if (!sid || !tok || !from || !intl(to)) return;
  try {
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, { method: 'POST', headers: { Authorization: 'Basic ' + Buffer.from(`${sid}:${tok}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ To: `+${intl(to)}`, From: from, Body: text.slice(0, 600) }) });
    if (!r.ok) console.error('SMS send failed:', r.status, (await r.text()).slice(0, 300));
  } catch (e) { console.error('SMS send failed:', e.message); }
}
// Reaches a customer on every channel that is switched on — only after the change is saved.
function tellCustomer(c, subject, text, link = '') {
  const s = D().settings;
  const { name, email, phone } = c;
  notifyUser(c, text, link);
  db.afterCommit(() => Promise.all([
    sendMail(email, `${subject} — ${s.siteName}`, `Hello ${name},\n\n${text}\n\n${s.siteName}\n${s.phone}`),
    sendWhatsApp(phone, `Hello ${name}, ${text} — ${s.siteName}`),
    sendSMS(phone, `${s.siteName}: ${text}`),
  ]));
}
// In-site notification for the account that owns the record. Records are matched by the account
// that created them; an address-only match counts only when that account has verified the address.
// `link` (optional) is a page on this site that the notification opens, e.g. /account/agreements.
function notifyUser(c, text, link = '') {
  const u = D().users.find((x) => (c.userId ? x.id === c.userId : !!c.email && x.emailVerified && x.email === c.email));
  if (!u) return;
  u.notifications = [{ id: crypto.randomUUID(), text, ...(link ? { link } : {}), read: false, createdAt: new Date().toISOString() }, ...(u.notifications || [])].slice(0, 30);
}
function notify(text, link, lead) {
  D().notifications.unshift({ id: crypto.randomUUID(), text, link, read: false, createdAt: new Date().toISOString() });
  D().notifications = D().notifications.slice(0, 200);
  const s = D().settings;
  const body = `${text}\n\n${lead ? JSON.stringify(lead, null, 2) : ''}\n\nOpen the dashboard: ${SITE_URL}/admin`;
  db.afterCommit(() => Promise.all([
    sendMail(process.env.ADMIN_EMAIL || s.email, `[${s.siteName}] ${text}`, body),
    sendWhatsApp(process.env.ADMIN_WHATSAPP, `${s.siteName}: ${text}`),
    sendSMS(process.env.ADMIN_SMS, `${s.siteName}: ${text}`),
  ]));
}

// Follow-ups, visit slots, ledger, milestones, investors (server/phase2.js)
const p2 = createPhase2({ D, db, clean, bad, auth, staff, adminOnly, notify, notifyUser, tellCustomer, publicUser });

// ---------- record ownership ----------
// A record belongs to an account only through its userId. Enquiries, visits and submissions made
// while signed out are linked to an account by email address only after that account has verified
// the address (on verification, on password reset, and on each sign-in).
const owns = (u) => (x) => !!x.userId && x.userId === u.id;
function claimRecords(u) {
  if (!u.emailVerified || !u.email) return 0;
  let n = 0;
  for (const k of ['leads', 'visits', 'submissions']) for (const x of D()[k]) if (!x.userId && x.email && x.email === u.email) { x.userId = u.id; n++; }
  return n;
}

// ---------- public: config ----------
app.get('/api/config', (req, res) => {
  const props = D().properties.filter((p) => p.approval === 'approved');
  const cities = {};
  for (const p of [...props, ...D().plantations, ...D().projects]) cities[p.city] = (cities[p.city] || 0) + 1;
  res.json({
    settings: D().settings,
    amenities: D().amenities,
    cities: Object.entries(cities).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count })),
    areas: [...new Set(props.map((p) => `${p.areaName}, ${p.city}`))].sort(),
    counts: { buy: props.filter((p) => p.listingType === 'buy').length, rent: props.filter((p) => p.listingType === 'rent').length, lease: props.filter((p) => p.listingType === 'lease').length, plantation: D().plantations.length, projects: D().projects.length },
    analytics: { ga4: process.env.GA4_ID || '', gtm: process.env.GTM_ID || '', pixel: process.env.META_PIXEL_ID || '' },
    projectCategories: PROJECT_CATEGORIES,
    // A browser key for the Maps JavaScript API (restrict it to your domain in Google Cloud). Without
    // it, listing pages still show the keyless embed map; only the multi-pin results map is hidden.
    mapsKey: process.env.GOOGLE_MAPS_API_KEY || '',
    // Languages offered in the switcher. The requirements do not name any yet, so only English is
    // published. SITE_LANGUAGES=en,hi,te adds languages that have a dictionary in client/src/i18n.
    // I18N_PSEUDO=1 adds a pseudo-language used only to test which text is translatable.
    i18n: { languages: (process.env.SITE_LANGUAGES || 'en,hi,te').split(',').map((x) => x.trim()).filter(Boolean), pseudo: process.env.I18N_PSEUDO === '1' },
    payments: p3?.PROVIDER || 'sandbox', signing: p3?.SIGNING || 'sandbox',
  });
});

// ---------- public: properties ----------
const PROJECT_CATEGORIES = ['Residential Projects', 'Villa Projects', 'Plot Projects', 'Commercial Projects', 'Land Projects', 'Plantation Projects'];
// Fields used internally (owner account, review trail) that the public website does not need.
const PRIVATE_PROP = ['ownerId', 'submissionId', 'verificationRequested'];
const publicProp = (p) => { const o = { ...p }; PRIVATE_PROP.forEach((k) => delete o[k]); return o; };
function filterProps(q, list) {
  const n = (v) => (v === undefined || v === '' ? null : Number(v));
  const text = clean(q.q, 80).toLowerCase();
  const am = q.amenities ? String(q.amenities).split(',').filter(Boolean) : [];
  let out = list.filter((p) => {
    if (q.type && p.listingType !== q.type) return false;
    if (q.category && p.category !== q.category) return false;
    if (q.subType && p.subType !== q.subType) return false;
    if (q.city && p.city !== q.city) return false;
    if (q.state && p.state !== q.state) return false;
    if (text && !`${p.title} ${p.city} ${p.areaName} ${p.district} ${p.state} ${p.subType} ${p.category} ${p.id}`.toLowerCase().includes(text)) return false;
    if (n(q.minPrice) !== null && p.price < n(q.minPrice)) return false;
    if (n(q.maxPrice) !== null && p.price > n(q.maxPrice)) return false;
    if (n(q.minArea) !== null && toSqft(p) < n(q.minArea)) return false;
    if (n(q.maxArea) !== null && toSqft(p) > n(q.maxArea)) return false;
    // built-up area is always recorded in sq ft; listings without one are left out when it is filtered on
    if (n(q.minBuiltUp) !== null && !((p.builtUpArea || 0) >= n(q.minBuiltUp) && p.builtUpArea > 0)) return false;
    if (n(q.maxBuiltUp) !== null && !(p.builtUpArea > 0 && p.builtUpArea <= n(q.maxBuiltUp))) return false;
    // project type = category of the project the listing belongs to
    if (q.projectType && projectOf(p)?.category !== q.projectType) return false;
    if (n(q.beds) && p.bedrooms < n(q.beds)) return false;
    if (n(q.baths) && p.bathrooms < n(q.baths)) return false;
    if (q.furnishing && p.furnishing !== q.furnishing) return false;
    if (q.parking === '1' && !p.parking) return false;
    if (q.status && p.status !== q.status) return false;
    if (q.featured === '1' && !p.featured) return false;
    if (am.length && !am.every((a) => p.amenities.includes(a))) return false;
    return true;
  });
  const sorts = {
    latest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    area: (a, b) => toSqft(b) - toSqft(a),
    featured: (a, b) => Number(b.featured) - Number(a.featured) || b.createdAt.localeCompare(a.createdAt),
    popular: (a, b) => b.views - a.views,
  };
  return out.sort(sorts[q.sort] || sorts.featured);
}
const projectOf = (p) => (p.projectId ? D().projects.find((x) => x.id === p.projectId) : null);
app.get('/api/properties', (req, res) => {
  const all = filterProps(req.query, D().properties.filter((p) => p.approval === 'approved'));
  if (req.query.ids) {
    const ids = String(req.query.ids).split(',');
    return res.json({ items: D().properties.filter((p) => ids.includes(p.id) && p.approval === 'approved').map(publicProp), total: ids.length });
  }
  // ?pins=1 returns just what the results map needs, for every matching listing (not one page)
  if (req.query.pins === '1') return res.json({ total: all.length, pins: all.map((p) => ({ id: p.id, slug: p.slug, title: p.title, price: p.price, listingType: p.listingType, priceUnit: p.priceUnit || '', areaName: p.areaName, city: p.city, lat: Number(p.lat) || 0, lng: Number(p.lng) || 0, image: (p.images || [])[0] || '' })) });
  const limit = Math.min(Number(req.query.limit) || 12, 60);
  const page = Math.max(Number(req.query.page) || 1, 1);
  res.json({ items: all.slice((page - 1) * limit, page * limit).map(publicProp), total: all.length, page, pages: Math.ceil(all.length / limit) || 1 });
});
app.get('/api/properties/:slug', (req, res) => {
  const p = D().properties.find((x) => x.slug === req.params.slug && x.approval === 'approved');
  if (!p) return bad(res, 'This listing is no longer available.', 404);
  // The view counter is best-effort: it is saved with the next change rather than on every view.
  p.views += 1;
  const similar = D().properties.filter((x) => x.id !== p.id && x.approval === 'approved' && x.listingType === p.listingType && (x.category === p.category || x.city === p.city)).slice(0, 3);
  const proj = projectOf(p);
  res.json({ item: { ...publicProp(p), project: proj ? { id: proj.id, name: proj.name, slug: proj.slug, category: proj.category } : null }, similar: similar.map(publicProp) });
});
app.get('/api/plantations', (req, res) => res.json({ items: D().plantations }));
app.get('/api/plantations/:slug', (req, res) => {
  const p = D().plantations.find((x) => x.slug === req.params.slug);
  return p ? res.json({ item: p }) : bad(res, 'Project not found.', 404);
});
app.get('/api/projects', (req, res) => {
  const items = D().projects.filter((p) => !req.query.category || p.category === req.query.category);
  res.json({ items, categories: PROJECT_CATEGORIES });
});
app.get('/api/projects/:slug', (req, res) => {
  const p = D().projects.find((x) => x.slug === req.params.slug);
  return p ? res.json({ item: p }) : bad(res, 'Project not found.', 404);
});

// ---------- public: leads, visits, submissions ----------
const LEAD_TYPES = ['enquiry', 'rental', 'lease', 'investment', 'brochure', 'floorplan', 'contact', 'callback'];
const LEAD_SOURCES = ['Website', 'Google Ads', 'Meta Ads', 'WhatsApp', 'Organic Search', 'Direct', 'Referral', 'Property Listing', 'Plantation Campaign'];
const LEAD_STATUS = ['New', 'Contacted', 'Follow-up', 'Interested', 'Site Visit Scheduled', 'Site Visit Completed', 'Negotiation', 'Converted', 'Not Interested', 'Closed'];
const VISIT_STATUS = ['Requested', 'Approved', 'Rejected', 'Rescheduled', 'Completed', 'Cancelled'];

function contactFields(b) {
  const name = clean(b.name, 80), phone = clean(b.phone, 20), email = clean(b.email, 120).toLowerCase();
  if (name.length < 2) return { error: 'Please enter your name.' };
  if (!isPhone(phone)) return { error: 'Please enter a valid mobile number.' };
  if (email && !isEmail(email)) return { error: 'Please enter a valid email address.' };
  if (!b.consent) return { error: 'Please tick the consent box so we can contact you.' };
  return { name, phone, email };
}

app.post('/api/leads', formLimiter, botCheck, async (req, res) => {
  const b = req.body || {};
  const c = contactFields(b);
  if (c.error) return bad(res, c.error);
  const cf = captchaFail(req);
  if (cf) return bad(res, cf);
  const type = LEAD_TYPES.includes(b.type) ? b.type : 'enquiry';
  const extra = {};
  for (const [k, v] of Object.entries(b.extra || {}).slice(0, 12)) extra[clean(k, 40)] = clean(v, 200);
  const user = userFromReq(req);
  const lead = {
    id: db.nextId('lead', 'L'), type, ...c,
    message: clean(b.message, 1000),
    source: LEAD_SOURCES.includes(b.source) ? b.source : 'Website',
    status: 'New', itemType: clean(b.itemType, 20), itemId: clean(b.itemId, 20), itemTitle: clean(b.itemTitle, 160),
    extra, notes: [], assignedTo: '', consent: true, userId: user?.id || '', createdAt: new Date().toISOString(),
  };
  D().leads.unshift(lead);
  notify(`New ${type} lead from ${lead.name}${lead.itemTitle ? ` — ${lead.itemTitle}` : ''}`, '/admin?tab=leads', lead);
  tellCustomer(lead, 'We received your enquiry', `Thank you for your enquiry${lead.itemTitle ? ` about "${lead.itemTitle}"` : ''}. Our team will call you on ${lead.phone} shortly. Reference: ${lead.id}.`);
  await db.commit();
  const out = { ok: true, id: lead.id };
  if (type === 'brochure' && lead.itemId) out.downloadUrl = `/api/brochure/${lead.itemId}?lead=${lead.id}`;
  res.json(out);
});

app.post('/api/visits', formLimiter, botCheck, async (req, res) => {
  const b = req.body || {};
  const c = contactFields(b);
  if (c.error) return bad(res, c.error);
  const date = clean(b.date, 10), time = clean(b.time, 5), itemId = clean(b.itemId, 20);
  const visitors = Math.min(Math.max(Number(b.visitors) || 1, 1), 50);
  const cf = captchaFail(req);
  if (cf) return bad(res, cf);
  // Opening days/hours, notice, booking window and capacity. Requests are handled one at a time,
  // so two people cannot both take the last place in a slot.
  const sp = p2.slotProblem({ date, time, itemId, visitors });
  if (sp) return bad(res, sp, /just been booked/.test(sp) ? 409 : 400, /just been booked/.test(sp) ? { code: 'SLOT_FULL' } : {});
  const user = userFromReq(req);
  const visit = { id: db.nextId('visit', 'V'), ...c, itemId: clean(b.itemId, 20), itemTitle: clean(b.itemTitle, 160), itemType: clean(b.itemType, 20), date, time, visitors, message: clean(b.message, 600), status: 'Requested', assignedTo: '', userId: user?.id || '', createdAt: new Date().toISOString() };
  D().visits.unshift(visit);
  notify(`Site visit requested by ${visit.name} — ${visit.itemTitle || 'general'} on ${date} at ${time}`, '/admin?tab=visits', visit);
  tellCustomer(visit, 'Site visit request received', `We have your request to visit "${visit.itemTitle || 'our property'}" on ${date} at ${time}. We will confirm by phone. Reference: ${visit.id}.`);
  await db.commit();
  res.json({ ok: true, id: visit.id });
});

// ---------- uploads ----------
// The browser's declared type is only a first filter. After the upload, the first bytes of every
// file are checked; anything that is not really a JPEG, PNG, WebP, AVIF (or PDF for documents),
// or whose content does not match its declared type, is deleted and the request is refused.
const IMG_TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/avif': '.avif' };
const DOC_TYPES = { ...IMG_TYPES, 'application/pdf': '.pdf' };
const MAX_FILE = 8 * 1024 * 1024;
function sniff(file) {
  const fd = fs.openSync(file, 'r');
  const b = Buffer.alloc(16);
  try { fs.readSync(fd, b, 0, 16, 0); } finally { fs.closeSync(fd); }
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (b.toString('latin1', 4, 8) === 'ftyp' && ['avif', 'avis'].includes(b.toString('latin1', 8, 12))) return 'image/avif';
  if (b.toString('latin1', 0, 5) === '%PDF-') return 'application/pdf';
  return '';
}
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, file.fieldname === 'documents' ? UP_PRIVATE : UP_PUBLIC),
  filename: (req, file, cb) => cb(null, crypto.randomBytes(12).toString('hex') + (DOC_TYPES[file.mimetype] || '')),
});
const upload = multer({
  storage, limits: { fileSize: MAX_FILE, files: 14, fields: 40, fieldSize: 100 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = file.fieldname === 'documents' ? DOC_TYPES[file.mimetype] : IMG_TYPES[file.mimetype];
    cb(ok ? null : new Error(file.fieldname === 'documents' ? 'Documents must be PDF, JPG or PNG.' : 'Images must be JPG, PNG or WebP.'), !!ok);
  },
});
const uploadedFiles = (req) => (Array.isArray(req.files) ? req.files : Object.values(req.files || {}).flat());
const dropFiles = (req) => uploadedFiles(req).forEach((f) => fs.rm(f.path, { force: true }, () => {}));
function checkUploads(req, res, next) {
  for (const f of uploadedFiles(req)) {
    const real = f.size > 0 ? sniff(f.path) : '';
    const allowed = f.fieldname === 'documents' ? DOC_TYPES : IMG_TYPES;
    if (!allowed[real] || real !== f.mimetype) {
      dropFiles(req);
      const what = f.fieldname === 'documents' ? 'a PDF, JPG or PNG file' : 'a JPG, PNG or WebP image';
      return bad(res, `“${clean(f.originalname, 80)}” is not ${what}. Please choose a different file.`);
    }
  }
  next();
}

app.post('/api/submissions', formLimiter, upload.fields([{ name: 'images', maxCount: 8 }, { name: 'documents', maxCount: 5 }]), checkUploads, writeLock, async (req, res) => {
  const b = req.body || {};
  if (b.website) { dropFiles(req); return res.json({ ok: true }); }
  const c = contactFields({ ...b, consent: b.consent === 'true' || b.consent === 'on' || b.consent === true });
  if (c.error) { dropFiles(req); return bad(res, c.error); }
  if (!clean(b.location, 160)) { dropFiles(req); return bad(res, 'Please tell us where the property is.'); }
  const cf = captchaFail(req);
  if (cf) { dropFiles(req); return bad(res, cf); }
  const listingType = ['buy', 'rent', 'lease'].includes(b.listingType) ? b.listingType : 'buy';
  const loc = submittedLocation(b);
  // Without a title from the owner, build a readable one: "2 BHK Apartment for rent in Madhapur".
  const beds = Number(b.bedrooms) > 0 && listingType !== 'lease' ? `${Math.min(Math.round(Number(b.bedrooms)), 20)} BHK ` : '';
  const title = clean(b.title, 140) || `${beds}${clean(b.category, 30) || 'Property'} for ${{ buy: 'sale', rent: 'rent', lease: 'lease' }[listingType]} in ${loc.areaName || clean(b.city, 60) || clean(b.location, 60)}`;
  if (loc.error) { dropFiles(req); return bad(res, loc.error); }
  const user = userFromReq(req);
  const sub = {
    id: db.nextId('sub', 'S'), ...c, listingType, title,
    category: clean(b.category, 30), location: clean(b.location, 160), city: clean(b.city, 60),
    area: Number(b.area) || 0, areaUnit: ['sq ft', 'sq yd', 'acres'].includes(b.areaUnit) ? b.areaUnit : 'sq ft',
    expectedPrice: Number(b.expectedPrice) || 0, description: clean(b.description, 2000), ownership: clean(b.ownership, 400),
    ...loc, details: submittedDetails(b, listingType),
    images: (req.files?.images || []).map((f) => `/uploads/${f.filename}`),
    documents: (req.files?.documents || []).map((f) => ({ file: f.filename, name: clean(f.originalname, 120) })),
    status: 'pending', userId: user?.id || '', createdAt: new Date().toISOString(),
  };
  D().submissions.unshift(sub);
  notify(`New property submitted by ${sub.name} — ${sub.title}`, '/admin?tab=submissions', { ...sub, documents: sub.documents.length });
  tellCustomer(sub, 'We received your property', `Thank you for submitting "${sub.title}". Reference: ${sub.id}. Status: pending approval. Our team will call you on ${sub.phone} to verify the details; the listing is published only after an administrator approves it.`);
  try { await db.commit(); } catch (e) { dropFiles(req); throw e; }
  res.json({ ok: true, id: sub.id });
});

// Optional location and property details sent with "List your property". Everything is optional
// except what the form already required; numbers are clamped, text is cleaned.
function submittedLocation(b) {
  const num = (v) => (v === undefined || v === '' ? null : Number(v));
  const lat = num(b.lat), lng = num(b.lng);
  if ((lat === null) !== (lng === null)) return { error: 'Please give both latitude and longitude, or leave both empty.' };
  if (lat !== null && (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0))) return { error: 'The map coordinates do not look right. Example: 17.4401, 78.3489' };
  return { areaName: clean(b.areaName, 80), district: clean(b.district, 60), state: clean(b.state, 60), lat: lat ?? 0, lng: lng ?? 0 };
}
function submittedDetails(b, listingType) {
  const n = (v, max = 1e12) => { const x = Number(v); return Number.isFinite(x) && x > 0 ? Math.min(Math.round(x), max) : 0; };
  const t = (v, max = 120) => clean(v, max);
  const d = {};
  if (listingType !== 'lease') Object.assign(d, { builtUpArea: n(b.builtUpArea, 1e7), bedrooms: n(b.bedrooms, 50), bathrooms: n(b.bathrooms, 50), parking: n(b.parking, 50), furnishing: ['Fully furnished', 'Semi-furnished', 'Unfurnished'].includes(b.furnishing) ? b.furnishing : '' });
  if (b.availableFrom !== undefined) d.availableFrom = t(b.availableFrom, 60);
  if (listingType === 'rent') d.rent = { deposit: n(b.deposit), maintenance: n(b.maintenance), leaseDuration: t(b.leaseDuration), tenantPref: t(b.tenantPref, 200) };
  if (listingType === 'lease') d.lease = { period: t(b.leasePeriod), advance: n(b.advance), intendedUse: t(b.intendedUse, 200), water: t(b.water), electricity: t(b.electricity), road: t(b.road), soil: t(b.soil) };
  return d;
}

// ---------- brochure (only after a lead is captured) ----------
app.get('/api/brochure/:id', (req, res) => {
  const lead = D().leads.find((l) => l.id === req.query.lead && l.type === 'brochure' && l.itemId === req.params.id);
  const p = D().projects.find((x) => x.id === req.params.id) || D().plantations.find((x) => x.id === req.params.id);
  if (!lead || !p) return bad(res, 'Please request the brochure from the project page.', 403);
  const s = D().settings;
  const rs = (n) => 'Rs. ' + Number(n).toLocaleString('en-IN');
  const doc = new PDFDocument({ size: 'A4', margin: 56 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${slugify(p.name)}-brochure.pdf"`);
  doc.pipe(res);
  doc.rect(0, 0, 595, 150).fill('#12372A');
  doc.fillColor('#F2A900').fontSize(12).text(s.siteName, 56, 48);
  doc.fillColor('#fff').fontSize(26).text(p.name, 56, 70, { width: 480 });
  doc.fillColor('#222').fontSize(11).text(`${p.areaName}, ${p.city}, ${p.state}`, 56, 175);
  doc.moveDown().fontSize(11).text(p.overview || p.description || '', { width: 480, lineGap: 3 });
  const row = (k, v) => { if (v) { doc.moveDown(0.5).fillColor('#666').fontSize(9).text(k).fillColor('#111').fontSize(11).text(String(v), { width: 480 }); } };
  if (p.configurations) {
    row('Category', p.category); row('Status', p.status); row('Possession', p.possession); row('Approvals', p.rera); row('Developer', p.developer);
    doc.moveDown().fillColor('#12372A').fontSize(14).text('Configurations and pricing');
    p.configurations.forEach((c) => doc.fillColor('#111').fontSize(11).text(`${c.name}  |  ${c.size}  |  from ${rs(c.price)}`));
    if (p.amenities?.length) { doc.moveDown().fillColor('#12372A').fontSize(14).text('Amenities'); doc.fillColor('#111').fontSize(11).text(p.amenities.join(', '), { width: 480 }); }
    if (p.advantages?.length) { doc.moveDown().fillColor('#12372A').fontSize(14).text('Location advantages'); p.advantages.forEach((a) => doc.fillColor('#111').fontSize(11).text('- ' + a)); }
    row('Investment information', p.investmentInfo);
  } else {
    row('Plantation type', p.plantationType); row('Total area', `${p.totalArea} acres (${p.availableArea} acres open)`); row('Stage', p.stage); row('Duration', p.duration);
    row('Profit sharing', `${p.share.investorPct}% ${p.share.investorLabel} : ${p.share.operatorPct}% ${p.share.operatorLabel}, after eligible expenses`);
    row('Minimum participation', `${rs(p.minInvestment)} ${p.investmentUnit || ''}`);
    doc.moveDown().fillColor('#8C3B2A').fontSize(14).text('Risk factors');
    p.risks.forEach((a) => doc.fillColor('#111').fontSize(10).text('- ' + a, { width: 480 }));
  }
  doc.moveDown(2).fillColor('#666').fontSize(8).text('This brochure is for information only and is not an offer or a guarantee of returns. Prices, plans and specifications may change. Please verify all documents independently before any transaction.', { width: 480 });
  doc.moveDown().fillColor('#111').fontSize(10).text(`${s.phone}  |  ${s.email}  |  ${s.address}`, { width: 480 });
  doc.end();
});

// ---------- auth ----------
// One-time links (email verification, password reset). Only a SHA-256 of the token is stored.
function issueLink(u, kind, hours) {
  const token = crypto.randomBytes(32).toString('base64url');
  u[`${kind}Hash`] = sha256(token);
  u[`${kind}Exp`] = Date.now() + hours * 3600 * 1000;
  return token;
}
function takeLink(kind, token) {
  if (typeof token !== 'string' || token.length < 20) return null;
  const h = sha256(token);
  const u = D().users.find((x) => x[`${kind}Hash`] === h);
  if (!u) return null;
  const ok = u[`${kind}Exp`] > Date.now();
  delete u[`${kind}Hash`]; delete u[`${kind}Exp`];
  return ok ? u : null;
}
function sendVerification(u) {
  const token = issueLink(u, 'verify', 24);
  u.verifySentAt = Date.now();
  const s = D().settings, email = u.email, name = u.name;
  db.afterCommit(() => sendMail(email, `Confirm your email — ${s.siteName}`, `Hello ${name},\n\nPlease confirm that this is your email address by opening the link below. It works once and expires in 24 hours.\n\n${SITE_URL}/verify-email?token=${token}\n\nOnce confirmed, enquiries and site visits you made earlier with this address will appear in your account.\n\nIf you did not create an account, you can ignore this email.\n\n${s.siteName}`));
}

app.post('/api/auth/register', loginLimiter, botCheck, async (req, res) => {
  const b = req.body || {};
  const name = clean(b.name, 80), email = clean(b.email, 120).toLowerCase(), phone = clean(b.phone, 20), password = String(b.password || '');
  if (name.length < 2) return bad(res, 'Please enter your name.');
  if (!isEmail(email)) return bad(res, 'Please enter a valid email address.');
  if (phone && !isPhone(phone)) return bad(res, 'Please enter a valid mobile number.');
  const role = b.role === 'owner' ? 'owner' : 'customer';
  const pp = passwordProblem(password, { role, email });
  if (pp) return bad(res, pp);
  if (D().users.some((u) => u.email === email)) return bad(res, 'An account with this email already exists. Sign in, or use “Forgot password” if it is yours.');
  const cf = captchaFail(req);
  if (cf) return bad(res, cf);
  const u = { id: db.nextId('user', 'U'), name, email, phone, role, passwordHash: bcrypt.hashSync(password, 10), emailVerified: false, mustChangePassword: false, tokenVersion: 0, savedSearches: [], notifications: [], createdAt: new Date().toISOString() };
  D().users.push(u);
  sendVerification(u);
  await db.commit();
  res.json({ token: sign(u), user: publicUser(u) });
});
app.post('/api/auth/login', loginLimiter, async (req, res) => {
  const email = clean(req.body?.email, 120).toLowerCase();
  const u = D().users.find((x) => x.email === email);
  if (!u || !bcrypt.compareSync(String(req.body?.password || ''), u.passwordHash)) return bad(res, 'Email or password is incorrect.', 401);
  if (claimRecords(u)) await db.commit();
  res.json({ token: sign(u), user: publicUser(u) });
});
app.get('/api/auth/me', authWith({ allowPasswordChange: true }), (req, res) => res.json({ user: publicUser(req.user) }));

app.post('/api/auth/verify-email', accountLimiter, async (req, res) => {
  const u = takeLink('verify', req.body?.token);
  if (!u) { await db.commit(); return bad(res, 'This confirmation link is invalid, already used or expired. Sign in and ask for a new one.'); }
  u.emailVerified = true;
  const linked = claimRecords(u);
  await db.commit();
  res.json({ ok: true, linked, user: publicUser(u) });
});
app.post('/api/auth/resend-verification', accountLimiter, authWith({ allowPasswordChange: true }), async (req, res) => {
  const u = req.user;
  if (u.emailVerified) return res.json({ ok: true, already: true });
  if (u.verifySentAt && Date.now() - u.verifySentAt < 60 * 1000) return bad(res, 'We just sent one. Please wait a minute before asking again.', 429);
  sendVerification(u);
  await db.commit();
  res.json({ ok: true });
});
app.post('/api/auth/forgot', accountLimiter, async (req, res) => {
  const email = clean(req.body?.email, 120).toLowerCase();
  const u = D().users.find((x) => x.email === email);
  if (u && !(u.resetSentAt && Date.now() - u.resetSentAt < 60 * 1000)) {
    const token = issueLink(u, 'reset', 1);
    u.resetSentAt = Date.now();
    const s = D().settings, name = u.name;
    db.afterCommit(() => sendMail(email, `Reset your password — ${s.siteName}`, `Hello ${name},\n\nUse the link below to choose a new password. It works once and expires in 1 hour.\n\n${SITE_URL}/reset-password?token=${token}\n\nIf you did not ask for this, you can ignore this email; your password has not changed.\n\n${s.siteName}`));
    await db.commit();
  }
  // Same answer whether or not the address has an account.
  res.json({ ok: true });
});
app.post('/api/auth/reset', accountLimiter, async (req, res) => {
  const pw = String(req.body?.password || '');
  const h = sha256(String(req.body?.token || ''));
  const target = D().users.find((x) => x.resetHash === h && x.resetExp > Date.now());
  const pp = passwordProblem(pw, target);
  if (target && pp) return bad(res, pp);
  const u = takeLink('reset', req.body?.token);
  if (!u) { await db.commit(); return bad(res, 'This reset link is invalid, already used or expired. Please ask for a new one.'); }
  u.passwordHash = bcrypt.hashSync(pw, 10);
  u.emailVerified = true; // they proved they control the address
  u.mustChangePassword = false;
  u.tokenVersion = (u.tokenVersion || 0) + 1; // signs out every other session
  claimRecords(u);
  await db.commit();
  res.json({ token: sign(u), user: publicUser(u) });
});
app.post('/api/auth/password', accountLimiter, authWith({ allowPasswordChange: true }), async (req, res) => {
  const u = req.user;
  if (!bcrypt.compareSync(String(req.body?.current || ''), u.passwordHash)) return bad(res, 'Your current password is not right.', 400);
  const pw = String(req.body?.password || '');
  const pp = passwordProblem(pw, u);
  if (pp) return bad(res, pp);
  if (bcrypt.compareSync(pw, u.passwordHash)) return bad(res, 'Please choose a password different from the current one.');
  u.passwordHash = bcrypt.hashSync(pw, 10);
  u.mustChangePassword = false;
  u.tokenVersion = (u.tokenVersion || 0) + 1;
  await db.commit();
  res.json({ token: sign(u), user: publicUser(u) });
});
// Sign out: the session token stops working on the server, not just in this browser. Tokens carry
// the account's tokenVersion, so bumping it ends this account's sessions on every device.
app.post('/api/auth/logout', authWith({ allowPasswordChange: true }), async (req, res) => {
  req.user.tokenVersion = (req.user.tokenVersion || 0) + 1;
  await db.commit();
  res.json({ ok: true });
});

app.get('/api/my/activity', auth(), (req, res) => {
  const u = req.user;
  const mine = owns(u);
  const props = D().properties.filter((p) => p.ownerId && p.ownerId === u.id);
  res.json({
    emailVerified: !!u.emailVerified,
    leads: D().leads.filter(mine).map(({ id, type, itemTitle, status, createdAt, message }) => ({ id, type, itemTitle, status, createdAt, message })),
    visits: D().visits.filter(mine).map(({ id, itemTitle, date, time, status }) => ({ id, itemTitle, date, time, status, canCancel: p2.VISIT_ACTIVE.includes(status) })),
    investments: (u.investments || []).length,
    agreements: D().agreements.filter((a) => a.userId === u.id && !!a.sentAt).length,
    payments: D().payments.filter((p) => p.userId === u.id).length,
    submissions: D().submissions.filter((x) => mine(x) && x.status !== 'approved').map(({ id, title, status, createdAt }) => ({ id, title, status, createdAt })),
    // an owner's live listings, each with the enquiries received for it
    listings: props.map((p) => ({ ...p, enquiries: D().leads.filter((l) => l.itemId === p.id).map(({ id, name, phone, message, status, createdAt }) => ({ id, name, phone, message, status, createdAt })) })),
    savedSearches: u.savedSearches || [],
    notifications: u.notifications || [],
  });
});
app.post('/api/my/notifications/read', auth(), async (req, res) => { (req.user.notifications || []).forEach((n) => (n.read = true)); await db.commit(); res.json({ ok: true }); });

// ---------- saved properties and comparison ----------
// Guests keep these lists in their browser. For signed-in users they are stored on the account, so
// they follow the person to another browser and are never left behind on a shared device.
const MAX_SAVED = 100, MAX_COMPARE = 3;
const cleanIds = (arr, max) => [...new Set((Array.isArray(arr) ? arr : []).filter((x) => typeof x === 'string' && /^TV-\d{1,8}$/.test(x)))]
  .filter((id) => D().properties.some((p) => p.id === id)).slice(0, max);
const lists = (u) => ({ saved: u.saved || [], compare: u.compare || [] });
app.get('/api/my/lists', auth(), (req, res) => res.json(lists(req.user)));
app.put('/api/my/lists', auth(), async (req, res) => {
  const u = req.user, b = req.body || {};
  if (b.compare !== undefined && Array.isArray(b.compare) && new Set(b.compare).size > MAX_COMPARE) return bad(res, `You can compare up to ${MAX_COMPARE} listings. Remove one first.`);
  if (b.saved !== undefined) u.saved = cleanIds(b.saved, MAX_SAVED);
  if (b.compare !== undefined) u.compare = cleanIds(b.compare, MAX_COMPARE);
  await db.commit();
  res.json(lists(u));
});
// Called right after sign-in with whatever the browser held as a guest. The account's own items
// come first; browser items are added without duplicates, up to the limits.
app.post('/api/my/lists/merge', auth(), async (req, res) => {
  const u = req.user, b = req.body || {};
  const before = JSON.stringify(lists(u));
  const guestSaved = cleanIds(b.saved, MAX_SAVED), guestCompare = cleanIds(b.compare, MAX_SAVED);
  const saved = cleanIds([...(u.saved || []), ...guestSaved], MAX_SAVED);
  const allCompare = [...new Set([...(u.compare || []), ...guestCompare])];
  const compare = cleanIds(allCompare, MAX_COMPARE);
  const dropped = allCompare.filter((id) => !compare.includes(id));
  const added = { saved: saved.filter((id) => !(u.saved || []).includes(id)).length, compare: compare.filter((id) => !(u.compare || []).includes(id)).length };
  u.saved = saved; u.compare = compare;
  if (JSON.stringify(lists(u)) !== before) await db.commit();
  res.json({ ...lists(u), added, dropped });
});

// Saved searches
app.post('/api/my/searches', auth(), async (req, res) => {
  const url = clean(req.body?.url, 400), label = clean(req.body?.label, 120);
  if (!/^\/(buy|rent|lease-land|plantation)(\?|$)/.test(url)) return bad(res, 'This search cannot be saved.');
  const u = req.user; u.savedSearches ??= [];
  if (!u.savedSearches.some((x) => x.url === url)) u.savedSearches.unshift({ id: crypto.randomUUID(), url, label: label || 'Saved search', createdAt: new Date().toISOString() });
  u.savedSearches = u.savedSearches.slice(0, 20);
  await db.commit();
  res.json({ savedSearches: u.savedSearches });
});
app.delete('/api/my/searches/:id', auth(), async (req, res) => { req.user.savedSearches = (req.user.savedSearches || []).filter((x) => x.id !== req.params.id); await db.commit(); res.json({ savedSearches: req.user.savedSearches }); });

// Owner self-service: edit, add photos, ask for verification, remove — only on their own listings.
const ownProp = (req) => D().properties.find((p) => p.id === req.params.id && !!p.ownerId && p.ownerId === req.user.id);
app.post('/api/my/upload', auth(), upload.array('images', 8), checkUploads, (req, res) => res.json({ urls: (req.files || []).map((f) => `/uploads/${f.filename}`) }));
app.put('/api/my/listings/:id', auth(), async (req, res) => {
  const p = ownProp(req), b = req.body || {};
  if (!p) return bad(res, 'Listing not found.', 404);
  if (b.title !== undefined) { const t = clean(b.title, 140); if (t.length < 5) return bad(res, 'Please give the listing a longer title.'); p.title = t; }
  if (b.description !== undefined) p.description = clean(b.description, 2000);
  for (const k of ['price', 'area', 'bedrooms', 'bathrooms', 'parking']) if (b[k] !== undefined && b[k] !== '') p[k] = Math.max(0, Number(b[k]) || 0);
  if (['', 'Fully furnished', 'Semi-furnished', 'Unfurnished'].includes(b.furnishing)) p.furnishing = b.furnishing;
  if (b.availableFrom !== undefined) p.availableFrom = clean(b.availableFrom, 60);
  if (Array.isArray(b.images)) { const imgs = b.images.filter((x) => typeof x === 'string' && /^\/(uploads|img)\/[\w.-]+$/.test(x)).slice(0, 12); if (imgs.length) p.images = imgs; }
  p.approval = 'pending'; // edits are checked again before they go public
  notify(`Owner ${req.user.name} edited listing ${p.id} — needs re-approval`, '/admin?tab=properties');
  await db.commit();
  res.json({ item: p });
});
app.post('/api/my/listings/:id/verify', auth(), async (req, res) => {
  const p = ownProp(req);
  if (!p) return bad(res, 'Listing not found.', 404);
  p.verificationRequested = true;
  notify(`Owner ${req.user.name} requested verification for ${p.id} — ${p.title}`, '/admin?tab=properties');
  await db.commit();
  res.json({ item: p });
});
app.delete('/api/my/listings/:id', auth(), async (req, res) => {
  const p = ownProp(req);
  if (!p) return bad(res, 'Listing not found.', 404);
  D().properties = D().properties.filter((x) => x.id !== p.id);
  notify(`Owner ${req.user.name} removed listing ${p.id} — ${p.title}`, '/admin?tab=properties');
  await db.commit();
  res.json({ ok: true });
});
app.delete('/api/my/submissions/:id', auth(), async (req, res) => {
  const before = D().submissions.length;
  D().submissions = D().submissions.filter((x) => !(x.id === req.params.id && owns(req.user)(x) && x.status !== 'approved'));
  if (D().submissions.length === before) return bad(res, 'Submission not found.', 404);
  await db.commit();
  res.json({ ok: true });
});

// ---------- admin ----------
app.get('/api/admin/stats', staff, (req, res) => {
  const P = D().properties, L = D().leads;
  const count = (arr, key) => arr.reduce((m, x) => ((m[x[key]] = (m[x[key]] || 0) + 1), m), {});
  res.json({
    stats: {
      'Total properties': P.length,
      'Properties for sale': P.filter((p) => p.listingType === 'buy').length,
      'Rental properties': P.filter((p) => p.listingType === 'rent').length,
      'Lease properties': P.filter((p) => p.listingType === 'lease').length,
      'Plantation projects': D().plantations.length,
      'Total leads': L.length,
      'New leads': L.filter((l) => l.status === 'New').length,
      'Site visits': D().visits.length,
      'Active projects': D().projects.length,
      Investors: new Set(L.filter((l) => l.type === 'investment').map((l) => l.phone)).size,
      Owners: new Set(D().submissions.map((s) => s.phone)).size + D().users.filter((u) => u.role === 'owner').length,
      'Pending approvals': D().submissions.filter((s) => s.status === 'pending').length + P.filter((p) => p.approval === 'pending').length,
      'Follow-ups overdue': p2.taskCounts().overdue,
      'Follow-ups due today': p2.taskCounts().today,
    },
    byStatus: count(L, 'status'), bySource: count(L, 'source'), byType: count(L, 'type'),
    recent: L.slice(0, 6),
    meta: { LEAD_STATUS, LEAD_SOURCES, VISIT_STATUS, salesTeam: D().settings.salesTeam },
  });
});

// Generic create / update / delete for the three catalogue collections.
const COLLECTIONS = { properties: 'TV', plantations: 'PL', projects: 'PR' };
const LOCKED = ['id', 'slug', 'createdAt', 'views'];
for (const col of Object.keys(COLLECTIONS)) {
  app.get(`/api/admin/${col}`, staff, (req, res) => res.json({ items: D()[col] }));
  app.post(`/api/admin/${col}`, staff, async (req, res) => {
    const b = req.body || {};
    const title = clean(b.title || b.name, 160);
    if (!title) return bad(res, 'A title is required.');
    const id = db.nextId('prop', COLLECTIONS[col]);
    const base = col === 'properties'
      ? { status: 'available', approval: 'approved', featured: false, views: 0, amenities: [], images: [], nearby: [], owner: { name: '', type: 'Owner' }, bedrooms: 0, bathrooms: 0, parking: 0 }
      : col === 'plantations'
        ? { status: 'open', share: { investorPct: 50, operatorPct: 50, investorLabel: 'Investor / Landowner', operatorLabel: 'Operating Partner / Project Manager' }, parties: {}, terms: {}, risks: [], financials: { totalInvestment: 0, expenses: 0, revenue: 0, progress: 0 }, images: [], nearby: [] }
        : { configurations: [], amenities: [], gallery: [], floorPlans: [], advantages: [], nearby: [] };
    const item = { ...base, ...b, id, slug: `${slugify(title)}-${id.split('-')[1]}`, createdAt: new Date().toISOString() };
    D()[col].unshift(item);
    await db.commit();
    res.json({ item });
  });
  app.put(`/api/admin/${col}/:id`, staff, async (req, res) => {
    const item = D()[col].find((x) => x.id === req.params.id);
    if (!item) return bad(res, 'Not found.', 404);
    const b = { ...req.body }; LOCKED.forEach((k) => delete b[k]);
    if (b.share) {
      const i = Math.min(Math.max(Number(b.share.investorPct) || 0, 0), 100);
      b.share = { ...item.share, ...b.share, investorPct: i, operatorPct: 100 - i };
    }
    Object.assign(item, b);
    await db.commit();
    res.json({ item });
  });
  app.delete(`/api/admin/${col}/:id`, adminOnly, async (req, res) => {
    D()[col] = D()[col].filter((x) => x.id !== req.params.id);
    await db.commit();
    res.json({ ok: true });
  });
}

app.post('/api/admin/upload', staff, upload.array('images', 12), checkUploads, (req, res) => res.json({ urls: (req.files || []).map((f) => `/uploads/${f.filename}`) }));

app.get('/api/admin/leads', staff, (req, res) => res.json({ items: D().leads }));
app.put('/api/admin/leads/:id', staff, async (req, res) => {
  const l = D().leads.find((x) => x.id === req.params.id);
  if (!l) return bad(res, 'Not found.', 404);
  const b = req.body || {};
  if (LEAD_STATUS.includes(b.status) && b.status !== l.status) { l.status = b.status; notifyUser(l, `Your enquiry ${l.id}${l.itemTitle ? ` about "${l.itemTitle}"` : ''} is now: ${b.status}.`); }
  if (LEAD_SOURCES.includes(b.source)) l.source = b.source;
  if (b.assignedTo !== undefined) l.assignedTo = clean(b.assignedTo, 60);
  if (b.note) l.notes.push({ text: clean(b.note, 600), by: req.user.name, at: new Date().toISOString() });
  await db.commit();
  res.json({ item: l });
});
app.delete('/api/admin/leads/:id', adminOnly, async (req, res) => { D().leads = D().leads.filter((x) => x.id !== req.params.id); await db.commit(); res.json({ ok: true }); });
app.get('/api/admin/leads.csv', staff, (req, res) => {
  const cols = ['id', 'createdAt', 'type', 'name', 'phone', 'email', 'itemTitle', 'source', 'status', 'assignedTo', 'message'];
  // Prefix cells that start with = + - @ so spreadsheets do not run them as formulas.
  const esc = (v) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="leads.csv"');
  res.send('\uFEFF' + [cols.join(','), ...D().leads.map((l) => cols.map((c) => esc(l[c])).join(','))].join('\n'));
});

app.get('/api/admin/visits', staff, (req, res) => res.json({ items: D().visits }));
app.put('/api/admin/visits/:id', staff, async (req, res) => {
  const v = D().visits.find((x) => x.id === req.params.id);
  if (!v) return bad(res, 'Not found.', 404);
  const b = req.body || {};
  const next = { status: VISIT_STATUS.includes(b.status) ? b.status : v.status, date: /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : v.date, time: /^\d{2}:\d{2}$/.test(b.time || '') ? b.time : v.time };
  const moved = next.date !== v.date || next.time !== v.time;
  const reactivated = p2.VISIT_ACTIVE.includes(next.status) && !p2.VISIT_ACTIVE.includes(v.status);
  if (p2.VISIT_ACTIVE.includes(next.status) && (moved || reactivated)) {
    const sp = p2.slotProblem({ date: next.date, time: next.time, itemId: v.itemId, visitors: v.visitors, excludeId: v.id, admin: true });
    if (sp) return bad(res, sp, 409, { code: 'SLOT_UNAVAILABLE' });
  }
  if (moved && !b.status) next.status = 'Rescheduled';
  Object.assign(v, next);
  if (next.status === 'Cancelled' && !v.cancelledAt) { v.cancelledAt = new Date().toISOString(); v.cancelledBy = req.user.name; }
  if (b.assignedTo !== undefined) v.assignedTo = clean(b.assignedTo, 60);
  if (b.status || moved) { v.reminded = false; tellCustomer(v, `Your site visit is ${v.status.toLowerCase()}`, `Your visit to "${v.itemTitle || 'our property'}" is now ${v.status.toLowerCase()}. Date: ${v.date}, time: ${v.time}.`); }
  await db.commit();
  res.json({ item: v });
});

app.get('/api/admin/submissions', staff, (req, res) => res.json({ items: D().submissions }));
app.put('/api/admin/submissions/:id', staff, async (req, res) => {
  const s = D().submissions.find((x) => x.id === req.params.id);
  if (!s) return bad(res, 'Not found.', 404);
  const action = req.body?.action;
  // A submission produces at most one listing, however many times "approve" is pressed.
  const existing = D().properties.find((p) => p.submissionId === s.id);
  if (action === 'reject') {
    if (s.status === 'approved' || existing) return bad(res, 'This submission is already published. To take it down, change the listing in Properties (Approval: Rejected, or delete it).', 409);
    if (s.status !== 'rejected') { s.status = 'rejected'; tellCustomer(s, 'Update on your property submission', `We could not approve "${s.title}" for listing. Please contact us for details.`); }
  }
  if (action === 'approve' && existing) {
    if (s.status !== 'approved') s.status = 'approved';
    s.listingId = existing.id; s.listingSlug = existing.slug;
    await db.commit();
    return res.json({ item: s, listing: { id: existing.id, slug: existing.slug }, already: true });
  }
  let listing = null;
  if (action === 'approve') {
    s.status = 'approved';
    const id = db.nextId('prop', 'TV');
    const parts = s.location.split(',').map((x) => x.trim()).filter(Boolean);
    const d = s.details || {};
    const prop = {
      id, slug: `${slugify(s.title)}-${id.split('-')[1]}`, title: s.title, listingType: s.listingType, category: s.category || 'House', subType: s.category || '',
      status: 'available', approval: 'approved', featured: false, verified: false, views: 0, price: s.expectedPrice, area: s.area, areaUnit: s.areaUnit,
      builtUpArea: d.builtUpArea || 0, bedrooms: d.bedrooms || 0, bathrooms: d.bathrooms || 0, parking: d.parking || 0, furnishing: d.furnishing || '',
      city: s.city || parts.at(-1) || '', areaName: s.areaName || parts[0] || '', district: s.district || '', state: s.state || '', address: s.location, lat: s.lat || 0, lng: s.lng || 0,
      description: s.description, amenities: [], images: s.images.length ? [...s.images] : ['/img/p54.webp'], video: '', floorPlan: '', docStatus: 'Submitted by owner — verification in progress',
      // Only the owner's name is published. Phone, email, ownership notes and documents stay in the submission.
      owner: { name: s.name, type: 'Owner' }, availableFrom: d.availableFrom || 'Immediately', nearby: [], createdAt: new Date().toISOString(), submissionId: s.id, ownerId: s.userId || '',
      ...(s.listingType === 'rent' ? { rent: { ...(d.rent || {}) } } : {}), ...(s.listingType === 'lease' ? { lease: { ...(d.lease || {}) }, priceUnit: 'per year' } : {}),
    };
    D().properties.unshift(prop);
    listing = { id: prop.id, slug: prop.slug };
    s.listingId = prop.id; s.listingSlug = prop.slug;
    tellCustomer(s, 'Your property is now listed', `"${s.title}" has been approved and is live on our website: ${SITE_URL}/property/${prop.slug}`);
  }
  await db.commit();
  res.json({ item: s, listing });
});
// Private documents: only signed-in staff can read them.
app.get('/api/admin/documents/:file', staff, (req, res) => {
  const f = path.join(UP_PRIVATE, path.basename(req.params.file));
  if (!fs.existsSync(f)) return bad(res, 'File not found.', 404);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition', 'inline');
  return res.sendFile(f);
});

app.get('/api/admin/notifications', staff, (req, res) => res.json({ items: D().notifications.slice(0, 40), unread: D().notifications.filter((n) => !n.read).length }));
app.post('/api/admin/notifications/read', staff, async (req, res) => { D().notifications.forEach((n) => (n.read = true)); await db.commit(); res.json({ ok: true }); });
app.put('/api/admin/settings', adminOnly, async (req, res) => {
  const b = req.body || {};
  if (b.settings) for (const k of ['siteName', 'tagline', 'phone', 'whatsapp', 'email', 'address', 'hours']) if (b.settings[k] !== undefined) D().settings[k] = clean(b.settings[k], 200);
  // Supplied translations of the legal pages: plain text only (tags removed), per language and page.
  if (b.settings?.legalI18n && typeof b.settings.legalI18n === 'object') {
    const out = {};
    for (const lang of ['hi', 'te']) for (const page of ['privacy', 'terms', 'disclaimer']) {
      const v = b.settings.legalI18n?.[lang]?.[page];
      if (typeof v === 'string' && v.trim()) (out[lang] ||= {})[page] = v.replace(/<[^>]*>/g, '').split(String.fromCharCode(13)).join('').slice(0, 40000);
    }
    D().settings.legalI18n = out;
  }
  if (Array.isArray(b.settings?.salesTeam)) D().settings.salesTeam = b.settings.salesTeam.map((x) => clean(x, 60)).filter(Boolean).slice(0, 30);
  if (Array.isArray(b.amenities)) D().amenities = [...new Set(b.amenities.map((x) => clean(x, 40)).filter(Boolean))].slice(0, 60);
  await db.commit();
  res.json({ settings: D().settings, amenities: D().amenities });
});

p2.register(app);
// Recommendations, chatbot, agreements, payments (server/phase2b.js)
const p3 = createPhase2b({ D, db, clean, bad, auth, staff, adminOnly, notify, notifyUser, tellCustomer, userFromReq, filterProps, publicProp, SITE_URL, PDFDocument, rateLimit });
p3.register(app);

app.use('/api', (req, res) => bad(res, 'Not found.', 404));

// ---------- SEO: sitemap, robots, per-page meta tags ----------
const STATIC_PAGES = {
  '/': ['Properties for sale, houses for rent, land for lease and plantation projects', 'Buy apartments, villas and plots, rent houses, lease agricultural land and explore profit-sharing plantation projects on one verified marketplace.'],
  '/buy': ['Properties for sale — apartments, villas, plots and farm land', 'Browse verified apartments, villas, independent houses, plots, commercial property and agricultural land for sale.'],
  '/rent': ['Houses and apartments for rent', 'Find rental houses, apartments, villas, shops and offices with rent, deposit and maintenance shown upfront.'],
  '/lease-land': ['Land for lease — agricultural, plantation, commercial and industrial', 'Agricultural land for lease with water, power, road and soil details. Long-term lease options from verified landowners.'],
  '/plantation': ['Plantation investment opportunities with profit sharing', 'Managed plantation projects with transparent profit-sharing terms, expenses and risk disclosures. Returns are not guaranteed.'],
  '/projects': ['Real estate projects — residential, villa, plot, commercial and plantation', 'Explore new residential, villa, plot, commercial, land and plantation projects with pricing, plans and brochures.'],
  '/investment': ['Farm land and plantation investment — how profit sharing works', 'Understand how revenue, eligible expenses and net profit are calculated before you participate in a plantation project.'],
  '/list-your-property': ['List your property for sale, rent or lease', 'Owners can submit a house, plot or land for sale, rent or lease. Listings go live after verification.'],
  '/about': ['About us', 'Who we are and how we verify the properties, land and plantation projects listed here.'],
  '/contact': ['Contact us', 'Call, WhatsApp or write to our team for property, rental, lease and plantation enquiries.'],
  '/privacy-policy': ['Privacy policy', 'How we collect, use and protect your information.'],
  '/terms': ['Terms and conditions', 'The terms that apply when you use this website.'],
  '/disclaimer': ['Disclaimer and risk disclosure', 'Property verification disclaimer and plantation investment risk disclosure.'],
};
const NOINDEX = /^\/(admin|account|verify-email|reset-password|forgot-password|pay)/;
app.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /account\nDisallow: /verify-email\nDisallow: /reset-password\nSitemap: ${SITE_URL}/sitemap.xml\n`));
app.get('/sitemap.xml', (req, res) => {
  const urls = [
    ...Object.keys(STATIC_PAGES),
    ...D().properties.filter((p) => p.approval === 'approved').map((p) => `/property/${p.slug}`),
    ...D().plantations.map((p) => `/plantation/${p.slug}`),
    ...D().projects.map((p) => `/projects/${p.slug}`),
  ];
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${SITE_URL}${u}</loc></url>`).join('\n')}\n</urlset>`);
});

app.use('/uploads', express.static(UP_PUBLIC, { maxAge: '30d' }));
app.use(express.static(DIST, { maxAge: '1h', index: false, setHeaders: (res, p) => { if (/\/assets\//.test(p) || /\.(webp|svg|woff2)$/.test(p)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); } }));

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function metaFor(url) {
  const s = D().settings;
  const p = url.split('?')[0].replace(/\/$/, '') || '/';
  let title, desc, image = '/img/p02.webp', ld = null;
  const m = p.match(/^\/(property|plantation|projects)\/([^/]+)$/);
  if (m) {
    const [, kind, slug] = m;
    const item = (kind === 'property' ? D().properties : kind === 'plantation' ? D().plantations : D().projects).find((x) => x.slug === slug);
    if (item) {
      title = `${item.title || item.name} — ${item.areaName}, ${item.city}`;
      desc = (item.description || item.overview || '').slice(0, 158);
      image = (item.images || item.gallery || [image])[0];
      ld = kind === 'property'
        ? { '@context': 'https://schema.org', '@type': 'RealEstateListing', name: item.title, description: desc, url: SITE_URL + p, image: SITE_URL + image, datePosted: item.createdAt, offers: { '@type': 'Offer', price: item.price, priceCurrency: 'INR' }, address: { '@type': 'PostalAddress', addressLocality: item.city, addressRegion: item.state, addressCountry: 'IN' } }
        : { '@context': 'https://schema.org', '@type': 'Place', name: item.name, description: desc, url: SITE_URL + p, address: { '@type': 'PostalAddress', addressLocality: item.city, addressRegion: item.state, addressCountry: 'IN' } };
    }
  }
  if (!title && STATIC_PAGES[p]) [title, desc] = STATIC_PAGES[p];
  if (!title) { title = s.tagline; desc = STATIC_PAGES['/'][1]; }
  if (p === '/') ld = { '@context': 'https://schema.org', '@type': 'RealEstateAgent', name: s.siteName, url: SITE_URL, telephone: s.phone, email: s.email, address: s.address };
  const full = `${title} | ${s.siteName}`;
  // A plain-HTML first screen. It shows instantly (before the JavaScript loads), gives search engines a real
  // heading to read, and is replaced by the live page as soon as React starts.
  const shell = p.startsWith('/admin') ? '' : p === '/'
    ? `<section class="relative flex min-h-[100svh] flex-col justify-end overflow-hidden bg-forest-950 pb-10 pt-28 text-white sm:pb-16"><img src="/img/p02.webp" srcset="/img/t/p02.webp 640w, /img/m/p02.webp 860w, /img/p02.webp 1280w" sizes="100vw" alt="" class="absolute inset-0 h-full w-full object-cover"><div class="absolute inset-0 bg-gradient-to-t from-forest-950 via-forest-950/55 to-forest-950/40"></div><div class="wrap relative"><h1 class="max-w-5xl text-[2.6rem] font-extrabold leading-[0.98] sm:text-7xl lg:text-[5.5rem]"><span class="block pb-1">Homes, plots and land</span><span class="block pb-1 text-marigold">you can own outright.</span></h1><p class="mt-5 max-w-xl text-xl text-white/80">Apartments, villas, independent houses, plots, commercial space and farm land — each with its documents checked before it is listed.</p><div class="mt-8 h-[30rem] sm:h-64 lg:h-52"></div></div></section>`
    : `<section class="relative min-h-screen overflow-hidden bg-forest-950 pt-32 pb-14 text-white sm:pt-40 sm:pb-20"><div class="wrap relative"><h1 class="mt-4 max-w-4xl text-4xl font-bold leading-[1.02] sm:text-6xl">${esc(title)}</h1><p class="mt-5 max-w-2xl text-lg text-white/75">${esc(desc)}</p></div></section>`;
  const head = `<title>${esc(full)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(SITE_URL + p)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(s.siteName)}">
<meta property="og:title" content="${esc(full)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(SITE_URL + p)}"><meta property="og:image" content="${esc(SITE_URL + image)}">
<meta name="twitter:card" content="summary_large_image">${NOINDEX.test(p) ? '\n<meta name="robots" content="noindex">' : ''}
${p === '/' ? '<link rel="preload" as="image" href="/img/p02.webp" imagesrcset="/img/t/p02.webp 640w, /img/m/p02.webp 860w, /img/p02.webp 1280w" imagesizes="100vw" fetchpriority="high">\n' : ''}${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}`;
  return { head, shell };
}
let indexHtml = null;
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  const f = path.join(DIST, 'index.html');
  if (!fs.existsSync(f)) return res.status(503).send('The website has not been built yet. Run "npm run build" once, then "npm start".');
  if (!indexHtml || process.env.NODE_ENV !== 'production') indexHtml = fs.readFileSync(f, 'utf8');
  res.setHeader('Cache-Control', 'no-cache');
  // One-time tokens in the address must not leak to other sites through the Referer header.
  if (/^\/(verify-email|reset-password)/.test(req.path)) res.setHeader('Referrer-Policy', 'no-referrer');
  const m = metaFor(req.originalUrl);
  res.send(indexHtml.replace(/<title>.*?<\/title>/s, '').replace('<!--seo-->', m.head).replace('<div id="root"></div>', `<div id="root">${m.shell}</div>`));
});

app.use((err, req, res, next) => {
  if (err instanceof StorageError) return bad(res, err.message, 503, { code: 'STORAGE_UNAVAILABLE' });
  if (err instanceof multer.MulterError) { dropFiles(req); return bad(res, err.code === 'LIMIT_FILE_SIZE' ? 'Each file must be under 8 MB.' : 'Too many files, or an unexpected file field.'); }
  if (err?.message?.startsWith('Images must') || err?.message?.startsWith('Documents must')) { dropFiles(req); return bad(res, err.message); }
  if (err?.type === 'entity.parse.failed') return bad(res, 'Invalid request.');
  console.error(err);
  bad(res, 'Something went wrong on our side. Please try again.', 500);
});

// Site-visit reminders: once an hour, remind anyone whose confirmed visit is today or tomorrow.
setInterval(async () => {
  const release = await acquire();
  try {
    const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
    let changed = false;
    for (const v of D().visits) {
      if (v.reminded || !['Approved', 'Rescheduled'].includes(v.status) || ![day(0), day(1)].includes(v.date)) continue;
      v.reminded = true; changed = true;
      tellCustomer(v, 'Site visit reminder', `A reminder of your visit to "${v.itemTitle || 'our property'}" on ${v.date} at ${v.time}.`);
    }
    if (changed) await db.commit();
  } catch (e) { console.error('Reminder job:', e.message); } finally { release(); }
}, 60 * 60 * 1000).unref();

// Daily data snapshot (see store.js).
autoSnapshot();
setInterval(autoSnapshot, 6 * 60 * 60 * 1000).unref();

const server = app.listen(PORT, () => {
  writePidFile(PORT);
  const staffUsers = D().users.filter((u) => ['admin', 'sales'].includes(u.role));
  const admins = staffUsers.filter((u) => u.role === 'admin');
  const flagged = staffUsers.filter((u) => u.mustChangePassword).length;
  let adminNote = '';
  if (!admins.length) adminNote = '\n  ! No admin account yet. Stop the server (Ctrl + C) and run:  npm run create-admin\n';
  else if (flagged) adminNote = `\n  ! ${flagged} staff account(s) still use a password that was published as a default.\n    They must choose a new password at their next sign-in (or run: npm run create-admin).\n`;
  console.log(`\n  ${D().settings.siteName} is running.\n\n  Website:      http://localhost:${PORT}\n  Admin panel:  http://localhost:${PORT}/admin\n  Data storage: ${db.backend}\n  Email:        ${mailer ? `SMTP (${process.env.SMTP_HOST})` : 'not configured — messages are logged without their content'}\n${adminNote}`);
});
server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `\n  Port ${PORT} is already in use. Stop the other program or set PORT in .env.\n` : e.message);
  process.exit(1);
});
