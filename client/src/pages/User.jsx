import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BadgeCheck, Bell, CheckCircle2, ImagePlus, Loader2, LogOut, MailCheck, MessageSquare, Pencil, Trash2, X } from 'lucide-react';
import { api, getToken } from '../lib/api';
import { useApp } from '../lib/store';
import { fmtDate, inr, priceSuffix, STATUS_LABEL, TYPE_LABEL } from '../lib/util';
import { Empty, Loading, PageHero, useSeo } from '../components/ui';
import { CardSkeleton, PropertyCard } from '../components/Cards';
import { useCaptcha } from '../components/LeadForm';
import Recommendations from '../components/Recommendations';
import { Modal } from '../components/ui';
import { useI18n, useT } from '../i18n';

export function Auth({ mode }) {
  const t = useT();
  const reg = mode === 'register';
  useSeo(reg ? t('Create an account') : t('Sign in'), '');
  const { login, user } = useApp();
  const nav = useNavigate();
  const [v, setV] = useState({ name: '', email: '', phone: '', password: '', role: 'customer', website: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const cap = useCaptcha();
  const bind = (k) => ({ value: v[k], onChange: (e) => setV((s) => ({ ...s, [k]: e.target.value })) });
  if (user) return <Navigate to={user.role === 'admin' || user.role === 'sales' ? '/admin' : '/account'} replace />;
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { const d = await api(reg ? '/auth/register' : '/auth/login', { method: 'POST', body: reg ? { ...v, ...cap.fields } : v }); login(d.token, d.user); nav(d.user.role === 'admin' || d.user.role === 'sales' ? '/admin' : '/account'); }
    catch (err) { setError(err.message); cap.refresh(); } finally { setBusy(false); }
  }
  return (
    <section className="grid min-h-screen bg-forest-950 lg:grid-cols-2">
      <div className="relative hidden lg:block"><motion.img src="/img/p01.webp" alt="" className="absolute inset-0 h-full w-full object-cover" initial={{ scale: 1.1 }} animate={{ scale: 1 }} transition={{ duration: 2 }} /><div className="absolute inset-0 bg-gradient-to-t from-forest-950 to-transparent" /><div className="absolute bottom-12 left-12 right-12 text-white"><h2 className="text-5xl font-extrabold leading-none">{t('Save listings. Track enquiries. Book visits.')}</h2></div></div>
      <div className="flex items-center justify-center px-4 pb-16 pt-28">
        <motion.form onSubmit={submit} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md rounded-3xl bg-paper p-7 sm:p-10">
          <h1 className="text-3xl font-extrabold text-forest-950">{reg ? t('Create your account') : t('Sign in')}</h1>
          <p className="mt-1 text-ink/60">{reg ? t('Already registered?') + ' ' : t('New here?') + ' '}<Link className="font-semibold text-forest-700 underline" to={reg ? '/login' : '/register'}>{reg ? t('Sign in') : t('Create an account')}</Link></p>
          <div className="mt-6 grid gap-4">
            <div className="absolute -left-[9999px]" aria-hidden><input tabIndex={-1} autoComplete="off" {...bind('website')} /></div>
            {reg && <div><label className="label">{t('Name')}</label><input className="field" required minLength={2} autoComplete="name" {...bind('name')} /></div>}
            <div><label className="label">{t('Email')}</label><input className="field" type="email" required autoComplete="email" {...bind('email')} /></div>
            {reg && <div><label className="label">{t('Mobile number')}</label><input className="field" type="tel" pattern="\+?[0-9][0-9\s\-]{8,15}" autoComplete="tel" {...bind('phone')} /></div>}
            <div><label className="label">{t('Password')}</label><input className="field" type="password" required minLength={reg ? 8 : 1} autoComplete={reg ? 'new-password' : 'current-password'} {...bind('password')} />{reg ? <p className="mt-1 text-xs text-ink/50">{t('At least 8 characters.')}</p> : <Link to="/forgot-password" className="mt-1.5 inline-block text-sm font-semibold text-forest-700 underline">{t('Forgot password?')}</Link>}</div>
            {reg && <div><span className="label">{t('I am a')}</span><div className="grid grid-cols-2 gap-2">{[['customer', 'Buyer / tenant / investor'], ['owner', 'Property or land owner']].map(([k, l]) => <button type="button" key={k} onClick={() => setV((s) => ({ ...s, role: k }))} className={`rounded-2xl border-2 px-3 py-3 text-sm font-semibold transition ${v.role === k ? 'border-forest-900 bg-forest-900 text-white' : 'border-forest-900/15'}`}>{t(l)}</button>)}</div></div>}
            {reg && cap.node}
            {error && <p role="alert" className="rounded-xl bg-clay/10 px-4 py-2.5 text-sm font-medium text-clay">{error}</p>}
            <button className="btn-gold w-full" disabled={busy}>{busy && <Loader2 size={18} className="animate-spin" />}{reg ? t('Create account') : t('Sign in')}</button>
          </div>
        </motion.form>
      </div>
    </section>
  );
}

// Notifications open the page they are about. Older notifications (saved before links were stored)
// about payments and agreements still open the payments page.
const noteLink = (n) => (typeof n.link === 'string' && n.link.startsWith('/') ? n.link : /^(Payment request |Payment )PAY-\d+|^Agreement AG-\d+|ready to review in My account → Agreements/.test(n.text || '') ? '/account/agreements' : '');
const tone = (s) => (/approved|Converted|Completed/i.test(s) ? 'bg-forest-700 text-white' : /reject|Not Interested|Closed/i.test(s) ? 'bg-clay text-white' : 'bg-marigold-soft text-forest-950');

function Sec({ title, rows, empty, render, loading, action }) {
  return (
    <section className="card p-6 sm:p-8"><div className="flex items-center justify-between gap-3"><h2 className="text-2xl font-bold text-forest-950">{title}</h2>{action}</div>
      {loading ? <div className="skeleton mt-4 h-20" /> : rows.length === 0 ? <p className="mt-3 text-ink/55">{empty}</p> : <ul className="mt-4 divide-y divide-forest-900/10">{rows.map(render)}</ul>}
    </section>
  );
}

// Owner's editor for one of their own live listings.
function EditListing({ item, onClose, onSaved }) {
  const t = useT();
  const { toast } = useApp();
  const [v, setV] = useState(item);
  const [busy, setBusy] = useState(false);
  const bind = (k) => ({ value: v[k] ?? '', onChange: (e) => setV((s) => ({ ...s, [k]: e.target.value })) });
  const upload = async (files) => {
    setBusy(true);
    try { const fd = new FormData(); [...files].forEach((f) => fd.append('images', f)); const d = await api('/my/upload', { method: 'POST', form: fd }); setV((s) => ({ ...s, images: [...s.images, ...d.urls].slice(0, 12) })); } catch (e) { toast(e.message, 'warn'); } finally { setBusy(false); }
  };
  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try { await api(`/my/listings/${item.id}`, { method: 'PUT', body: v }); toast('Changes sent for approval'); onSaved(); onClose(); } catch (err) { toast(err.message, 'warn'); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={save} className="grid gap-4">
      <p className="-mt-2 rounded-xl bg-marigold-soft px-4 py-2.5 text-sm">{t('After you save, the listing is hidden until our team approves the changes.')}</p>
      <div><label className="label">{t('Title')}</label><input className="field" required minLength={5} maxLength={140} {...bind('title')} /></div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div><label className="label">{t(item.listingType === 'rent' ? 'Monthly rent (₹)' : item.listingType === 'lease' ? 'Lease amount (₹)' : 'Price (₹)')}</label><input className="field" type="number" min={0} required {...bind('price')} /></div>
        <div><label className="label">{t('Area')} ({t(item.areaUnit)})</label><input className="field" type="number" min={0} step="any" {...bind('area')} /></div>
        <div><label className="label">{t('Available from')}</label><input className="field" maxLength={60} {...bind('availableFrom')} /></div>
        {item.listingType !== 'lease' && <><div><label className="label">{t('Bedrooms')}</label><input className="field" type="number" min={0} {...bind('bedrooms')} /></div><div><label className="label">{t('Bathrooms')}</label><input className="field" type="number" min={0} {...bind('bathrooms')} /></div><div><label className="label">{t('Parking')}</label><input className="field" type="number" min={0} {...bind('parking')} /></div></>}
      </div>
      {item.listingType !== 'lease' && <div><label className="label">{t('Furnishing')}</label><select className="field" {...bind('furnishing')}><option value="">{t('Not specified')}</option><option>{t('Fully furnished')}</option><option>{t('Semi-furnished')}</option><option>{t('Unfurnished')}</option></select></div>}
      <div><label className="label">{t('Description')}</label><textarea className="field min-h-28" maxLength={2000} {...bind('description')} /></div>
      <div><span className="label">{t('Photos')}</span>
        <div className="flex flex-wrap gap-2">
          {v.images.map((src, i) => <div key={src + i} className="relative h-20 w-28 overflow-hidden rounded-xl"><img src={src} alt="" className="h-full w-full object-cover" />{v.images.length > 1 && <button type="button" aria-label={t('Remove photo')} onClick={() => setV((s) => ({ ...s, images: s.images.filter((_, n) => n !== i) }))} className="absolute right-1 top-1 rounded-full bg-forest-950/80 p-1 text-white"><X size={12} /></button>}</div>)}
          <label className="grid h-20 w-28 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-forest-900/25 text-forest-700 hover:border-forest-900">{busy ? <Loader2 className="animate-spin" /> : <ImagePlus />}<input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => { upload(e.target.files); e.target.value = ''; }} /></label>
        </div>
      </div>
      <div className="flex justify-end gap-2"><button type="button" className="btn-line" onClick={onClose}>{t('Cancel')}</button><button className="btn-gold" disabled={busy}>{t('Save changes')}</button></div>
    </form>
  );
}

export function Account() {
  const { t, tx } = useI18n();
  useSeo(t('nav.account'), '');
  const { user, authReady, logout, toast } = useApp();
  const [d, setD] = useState(null);
  const [edit, setEdit] = useState(null);
  const [openEnq, setOpenEnq] = useState('');
  const load = useCallback(() => api('/my/activity').then(setD).catch(() => setD({ leads: [], visits: [], submissions: [], listings: [], savedSearches: [], notifications: [] })), []);
  useEffect(() => { if (user) load(); }, [user, load]);
  if (!authReady) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  const act = async (fn, msg) => { try { await fn(); toast(msg); load(); } catch (e) { toast(e.message, 'warn'); } };
  const unread = (d?.notifications || []).filter((n) => !n.read).length;
  const row = (title, sub, status) => (<><div className="min-w-0"><div className="truncate font-semibold">{title}</div><div className="text-sm text-ink/55">{sub}</div></div>{status && <span className={`chip shrink-0 ${tone(status)}`}>{status}</span>}</>);
  const L = 'flex items-center justify-between gap-4 py-3.5';
  const resend = () => act(() => api('/auth/resend-verification', { method: 'POST' }), `Confirmation email sent to ${user.email}`);

  return (
    <>
      <PageHero title={t('Hello, {name}', { name: user.name.split(' ')[0] })} text={user.email} image="/img/p23.webp" crumbs={[{ name: t('nav.account') }]}>
        <div className="mt-6 flex flex-wrap gap-3"><Link to="/saved" className="btn-gold">{t('Saved properties')}</Link><Link to="/compare" className="btn-ghost">{t('Compare')}</Link><Link to="/list-your-property" className="btn-ghost">{t('Add a property')}</Link>{d?.investments > 0 && <Link to="/account/investments" className="btn-ghost">{t('My investments')}</Link>}{(d?.agreements > 0 || d?.payments > 0) && <Link to="/account/agreements" className="btn-ghost">{t('Agreements and payments')}</Link>}<button className="btn-ghost" onClick={logout}><LogOut size={16} />{t('Sign out')}</button></div>
      </PageHero>
      <div className="wrap grid gap-6 py-12 lg:grid-cols-2">
        {!user.emailVerified && (
          <div role="status" className="flex flex-wrap items-center gap-4 rounded-3xl border border-marigold/50 bg-marigold-soft p-5 lg:col-span-2">
            <MailCheck className="shrink-0 text-forest-900" />
            <div className="min-w-0 flex-1"><div className="font-semibold text-forest-950">{t('Please confirm your email address')}</div><p className="text-sm text-ink/70">{t('We sent a link to {email}. Until you confirm it, enquiries and visits made earlier with this address are not shown in your account.', { email: user.email })}</p></div>
            <button className="btn-dark !py-2.5 text-sm" onClick={resend}>{t('Send the link again')}</button>
          </div>
        )}
        <div className="lg:col-span-2">
          <Sec title={unread ? t('Notifications ({n} new)', { n: unread }) : t('Notifications')} loading={!d} rows={d?.notifications || []} empty={t('Nothing new. Updates on your enquiries, visits and listings appear here.')}
            action={unread > 0 && <button className="text-sm font-semibold text-forest-700 underline" onClick={() => act(() => api('/my/notifications/read', { method: 'POST' }), 'Marked as read')}>{t('Mark all as read')}</button>}
            render={(n) => <li key={n.id} className="flex items-start gap-3 py-3"><Bell size={16} className={`mt-1 shrink-0 ${n.read ? 'text-ink/30' : 'text-marigold-deep'}`} /><div><div className={n.read ? 'text-ink/70' : 'font-semibold'}>{noteLink(n) ? <Link to={noteLink(n)} className="underline decoration-forest-900/30 underline-offset-2 hover:text-forest-700">{tx(n.text)}</Link> : tx(n.text)}</div><div className="text-xs text-ink/45">{fmtDate(n.createdAt)}</div></div></li>} />
        </div>

        <div className="lg:col-span-2">
          <Sec title={t('My live listings')} loading={!d} rows={d?.listings || []} empty={t('No live listings yet. Submit a property while signed in; once approved it appears here for you to manage.')}
            render={(p) => (
              <li key={p.id} className="py-4">
                <div className="flex flex-wrap items-center gap-4">
                  <img src={p.images?.[0]} alt="" className="h-16 w-24 shrink-0 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1"><div className="truncate font-display text-lg font-bold">{p.title}</div><div className="text-sm text-ink/55">{p.id} · {t(TYPE_LABEL[p.listingType])} · {inr(p.price)}{priceSuffix(p) ? ` ${priceSuffix(p)}` : ''}</div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5"><span className={`chip ${tone(p.approval)}`}>{p.approval === 'approved' ? t('Live') : p.approval === 'pending' ? t('Awaiting approval') : t('Rejected')}</span><span className="chip bg-paper">{t(STATUS_LABEL[p.status])}</span>{p.verified ? <span className="chip bg-leaf text-forest-950"><BadgeCheck size={12} />{t('Verified')}</span> : p.verificationRequested ? <span className="chip bg-marigold-soft">{t('Verification requested')}</span> : null}</div></div>
                  <div className="flex flex-wrap gap-1.5">
                    <button className="btn-line !px-3.5 !py-2 text-sm" onClick={() => setOpenEnq(openEnq === p.id ? '' : p.id)}><MessageSquare size={15} />{t(p.enquiries.length === 1 ? '{n} enquiry' : '{n} enquiries', { n: p.enquiries.length })}</button>
                    <button className="btn-line !px-3.5 !py-2 text-sm" onClick={() => setEdit(p)}><Pencil size={15} />{t('Edit')}</button>
                    {!p.verified && !p.verificationRequested && <button className="btn-line !px-3.5 !py-2 text-sm" onClick={() => act(() => api(`/my/listings/${p.id}/verify`, { method: 'POST' }), 'Verification requested')}><BadgeCheck size={15} />{t('Request verification')}</button>}
                    {p.approval === 'approved' && <Link to={`/property/${p.slug}`} className="btn-line !px-3.5 !py-2 text-sm">{t('View')}</Link>}
                    <button className="btn !px-3.5 !py-2 text-sm text-clay hover:bg-clay/10" onClick={() => window.confirm(t('Remove “{title}” from the website? This cannot be undone.', { title: p.title })) && act(() => api(`/my/listings/${p.id}`, { method: 'DELETE' }), 'Listing removed')}><Trash2 size={15} />{t('Remove')}</button>
                  </div>
                </div>
                {openEnq === p.id && (
                  <motion.ul initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-3 space-y-2 overflow-hidden">
                    {p.enquiries.length === 0 && <li className="rounded-xl bg-paper px-4 py-3 text-sm text-ink/55">{t('No enquiries yet.')}</li>}
                    {p.enquiries.map((e) => <li key={e.id} className="rounded-xl bg-paper px-4 py-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><b>{e.name} · <a className="underline" href={`tel:${e.phone}`}>{e.phone}</a></b><span className="text-ink/50">{fmtDate(e.createdAt)} · {e.status}</span></div>{e.message && <p className="mt-1 text-ink/70">{e.message}</p>}</li>)}
                  </motion.ul>
                )}
              </li>
            )} />
        </div>

        <Sec title={t('My enquiries')} loading={!d} rows={d?.leads || []} empty={t('No enquiries yet. Enquire on any listing while signed in and it appears here.')} render={(l) => <li key={l.id} className={L}>{row(l.itemTitle || t('General enquiry'), `${l.id} · ${fmtDate(l.createdAt)}`, t(l.status))}</li>} />
        <Sec title={t('My site visits')} loading={!d} rows={d?.visits || []} empty={t('No visits requested yet.')} render={(l) => <li key={l.id} className={L}>{row(l.itemTitle || t('Site visit'), t('{date} at {time}', { date: l.date, time: l.time }), t(l.status))}{l.canCancel && <button className="shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold text-clay hover:bg-clay/10" onClick={() => window.confirm(t('Cancel your visit on {date} at {time}?', { date: l.date, time: l.time })) && act(() => api(`/my/visits/${l.id}/cancel`, { method: 'POST' }), 'Visit cancelled')}>{t('Cancel visit')}</button>}</li>} />
        <Sec title={t('Saved searches')} loading={!d} rows={d?.savedSearches || []} empty={t('No saved searches. Use “Save search” on the Buy, Rent or Lease pages.')}
          render={(x) => <li key={x.id} className={L}><Link to={x.url} className="min-w-0 truncate font-semibold hover:text-forest-600">{x.label}</Link><button aria-label={t('Delete saved search {label}', { label: x.label })} className="shrink-0 rounded-full p-2 text-clay hover:bg-clay/10" onClick={() => act(() => api(`/my/searches/${x.id}`, { method: 'DELETE' }), 'Search removed')}><Trash2 size={15} /></button></li>} />
        <Sec title={t('Submitted, awaiting approval')} loading={!d} rows={d?.submissions || []} empty={t('Nothing waiting. New submissions show here until they are approved.')}
          render={(l) => <li key={l.id} className={L}>{row(l.title, `${l.id} · ${t('submitted {date}', { date: fmtDate(l.createdAt) })}`, t(l.status))}{l.status === 'pending' && <button aria-label={t('Withdraw {title}', { title: l.title })} className="shrink-0 rounded-full p-2 text-clay hover:bg-clay/10" onClick={() => window.confirm(t('Withdraw this submission?')) && act(() => api(`/my/submissions/${l.id}`, { method: 'DELETE' }), 'Submission withdrawn')}><Trash2 size={15} /></button>}</li>} />
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit ? `Edit ${edit.id}` : ''} wide>{edit && <EditListing key={edit.id} item={edit} onClose={() => setEdit(null)} onSaved={load} />}</Modal>
    </>
  );
}

function Shell({ title, children }) {
  return (
    <section className="grid min-h-screen place-items-center bg-forest-950 px-4 pb-16 pt-28">
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md rounded-3xl bg-paper p-7 sm:p-10">
        <h1 className="text-3xl font-extrabold text-forest-950">{title}</h1>
        {children}
      </motion.div>
    </section>
  );
}
const tokenFromUrl = (sp) => sp.get('token') || '';

export function VerifyEmail() {
  const t = useT();
  useSeo(t('Confirm your email'), '');
  const [sp] = useSearchParams();
  const { user, login } = useApp();
  const [state, setState] = useState({ busy: true });
  useEffect(() => {
    const token = tokenFromUrl(sp);
    // Take the one-time token out of the address bar and browser history straight away.
    window.history.replaceState(null, '', '/verify-email');
    if (!token) return setState({ error: t('This link is missing its code. Open the link from the email again.') });
    api('/auth/verify-email', { method: 'POST', body: { token } })
      .then((d) => { setState({ ok: true, linked: d.linked }); if (user && user.id === d.user.id) login(getToken(), d.user); })
      .catch((e) => setState({ error: e.message }));
  }, []); // eslint-disable-line
  return (
    <Shell title={t('Confirm your email')}>
      {state.busy && !state.ok && !state.error && <p className="mt-4 flex items-center gap-2 text-ink/70"><Loader2 className="animate-spin" size={18} />{t('Checking your link…')}</p>}
      {state.ok && <div className="mt-4"><p className="flex items-center gap-2 font-semibold text-forest-700"><CheckCircle2 size={20} />{t('Your email address is confirmed.')}</p>{state.linked > 0 && <p className="mt-2 text-ink/70">{t(state.linked === 1 ? '{n} earlier enquiry was added to your account.' : '{n} earlier enquiries were added to your account.', { n: state.linked })}</p>}<Link to={user ? '/account' : '/login'} className="btn-gold mt-6 w-full">{user ? t('Go to my account') : t('Sign in')}</Link></div>}
      {state.error && <div className="mt-4"><p role="alert" className="rounded-xl bg-clay/10 px-4 py-2.5 text-sm font-medium text-clay">{state.error}</p><Link to={user ? '/account' : '/login'} className="btn-line mt-6 w-full">{user ? t('Back to my account') : t('Sign in')}</Link></div>}
    </Shell>
  );
}

export function ForgotPassword() {
  const t = useT();
  useSeo(t('Forgot your password?'), '');
  const [email, setEmail] = useState('');
  const [state, setState] = useState({});
  const submit = async (e) => {
    e.preventDefault(); setState({ busy: true });
    try { await api('/auth/forgot', { method: 'POST', body: { email } }); setState({ sent: true }); } catch (err) { setState({ error: err.message }); }
  };
  return (
    <Shell title={t('Forgot your password?')}>
      {state.sent ? <p className="mt-4 text-ink/75">{t('If an account uses {email}, we have emailed it a link to choose a new password. The link expires in one hour.', { email })}</p> : (
        <form onSubmit={submit} className="mt-6 grid gap-4">
          <p className="text-ink/65">{t('Enter the email address you registered with and we will send you a reset link.')}</p>
          <div><label className="label" htmlFor="fp-email">{t('Email')}</label><input id="fp-email" className="field" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          {state.error && <p role="alert" className="rounded-xl bg-clay/10 px-4 py-2.5 text-sm font-medium text-clay">{state.error}</p>}
          <button className="btn-gold w-full" disabled={state.busy}>{state.busy && <Loader2 size={18} className="animate-spin" />}Send reset link</button>
        </form>
      )}
      <Link to="/login" className="mt-6 inline-block text-sm font-semibold text-forest-700 underline">{t('Back to sign in')}</Link>
    </Shell>
  );
}

export function ResetPassword() {
  const t = useT();
  useSeo(t('Choose a new password'), '');
  const [sp] = useSearchParams();
  const [token] = useState(() => tokenFromUrl(sp));
  const { login } = useApp();
  const nav = useNavigate();
  const [v, setV] = useState({ password: '', again: '' });
  const [state, setState] = useState({});
  useEffect(() => { window.history.replaceState(null, '', '/reset-password'); }, []);
  const submit = async (e) => {
    e.preventDefault();
    if (v.password !== v.again) return setState({ error: 'The two passwords do not match.' });
    setState({ busy: true });
    try { const d = await api('/auth/reset', { method: 'POST', body: { token, password: v.password } }); login(d.token, d.user); nav(['admin', 'sales'].includes(d.user.role) ? '/admin' : '/account'); }
    catch (err) { setState({ error: err.message }); }
  };
  return (
    <Shell title={t('Choose a new password')}>
      {!token ? <p role="alert" className="mt-4 rounded-xl bg-clay/10 px-4 py-2.5 text-sm font-medium text-clay">{t('This link is missing its code. Open the link from the email again, or')} <Link className="underline" to="/forgot-password">{t('ask for a new one')}</Link>.</p> : (
        <form onSubmit={submit} className="mt-6 grid gap-4">
          <div><label className="label" htmlFor="rp-1">{t('New password')}</label><input id="rp-1" className="field" type="password" required minLength={8} autoComplete="new-password" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} /><p className="mt-1 text-xs text-ink/50">{t('At least 8 characters (10 for staff accounts). Other devices will be signed out.')}</p></div>
          <div><label className="label" htmlFor="rp-2">{t('Type it again')}</label><input id="rp-2" className="field" type="password" required autoComplete="new-password" value={v.again} onChange={(e) => setV({ ...v, again: e.target.value })} /></div>
          {state.error && <p role="alert" className="rounded-xl bg-clay/10 px-4 py-2.5 text-sm font-medium text-clay">{state.error}</p>}
          <button className="btn-gold w-full" disabled={state.busy}>{state.busy && <Loader2 size={18} className="animate-spin" />}Save new password</button>
        </form>
      )}
    </Shell>
  );
}

function useByIds(ids) {
  const [items, setItems] = useState(null);
  const key = ids.join(',');
  useEffect(() => { if (!ids.length) return setItems([]); let on = true; api(`/properties?ids=${key}`).then((d) => on && setItems(d.items)).catch(() => on && setItems([])); return () => { on = false; }; }, [key]); // eslint-disable-line
  return items;
}

export function Saved() {
  const t = useT();
  useSeo(t('Saved properties'), '');
  const { saved, user, listsOnAccount } = useApp();
  const items = useByIds(saved);
  return (
    <>
      <PageHero title={t('Saved properties')} text={listsOnAccount ? t('Listings you marked with the heart, saved to your account ({email}) so they appear on any device you sign in on.', { email: user.email }) : t('Listings you marked with the heart, kept in this browser. Sign in to keep them on your account and see them on other devices.')} image="/img/p31.webp" crumbs={[{ name: t('nav.saved') }]} />
      <section className="wrap py-12">
        {!items ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"><CardSkeleton /><CardSkeleton /><CardSkeleton /></div>
          : items.length === 0 ? <Empty title={t('Nothing saved yet')} text={t('Tap the heart on any listing to keep it here.')} action={<Link to="/buy" className="btn-dark">{t('Browse properties')}</Link>} />
            : <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{items.map((p, i) => <PropertyCard key={p.id} p={p} index={i} />)}</div>}
        {items?.length > 0 && <Recommendations title={t('You may also like')} limit={3} />}
      </section>
    </>
  );
}

export function Compare() {
  const t = useT();
  useSeo(t('Compare properties'), '');
  const { compare, toggleCompare } = useApp();
  const items = useByIds(compare);
  const rows = [
    ['Price', (p) => p.listingType === 'buy' ? inr(p.price) : '—'], ['Rental amount', (p) => p.listingType === 'rent' ? `${inr(p.price)} ${t('/ month')}` : '—'], ['Lease terms', (p) => p.listingType === 'lease' ? `${inr(p.price)} ${t(priceSuffix(p))}, ${p.lease?.period || ''}` : '—'],
    ['Area', (p) => `${Number(p.area).toLocaleString('en-IN')} ${t(p.areaUnit)}`], ['Location', (p) => `${p.areaName}, ${p.city}`], ['Property type', (p) => `${t(p.category)}${p.subType ? ' — ' + t(p.subType) : ''}`],
    ['Bedrooms', (p) => p.bedrooms || '—'], ['Bathrooms', (p) => p.bathrooms || '—'], ['Availability', (p) => `${t(STATUS_LABEL[p.status])}${p.status === 'available' && p.availableFrom ? ' — ' + t(p.availableFrom) : ''}`], ['Amenities', (p) => p.amenities?.length ? p.amenities.map((a) => t(a)).join(', ') : '—'],
  ];
  return (
    <>
      <PageHero title={t('Compare properties')} text={t('Up to three listings, side by side.')} image="/img/p08.webp" crumbs={[{ name: t('Compare') }]} />
      <section className="wrap py-12">
        {!items ? <Loading /> : items.length === 0 ? <Empty title={t('No listings to compare')} text={t('Use the compare button on a listing card to add it here.')} action={<Link to="/buy" className="btn-dark">{t('Browse properties')}</Link>} /> : (
          <div className="overflow-x-auto rounded-3xl bg-white shadow-soft">
            <table className="w-full min-w-[40rem] text-left">
              <thead><tr><th className="w-40 p-5" />{items.map((p) => (
                <th key={p.id} className="p-5 align-top font-normal">
                  <motion.div layout className="relative"><button onClick={() => toggleCompare(p.id)} aria-label={t('Remove {title}', { title: p.title })} className="absolute right-2 top-2 z-10 rounded-full bg-forest-950/80 p-1.5 text-white"><X size={14} /></button>
                    <img src={p.images?.[0]} alt="" className="aspect-[4/3] w-full rounded-2xl object-cover" /><span className="chip mt-3 bg-forest-900 text-white">{TYPE_LABEL[p.listingType]}</span>
                    <Link to={`/property/${p.slug}`} className="mt-2 block font-display text-lg font-bold leading-snug hover:text-forest-600">{p.title}</Link></motion.div>
                </th>))}</tr></thead>
              <tbody>{rows.map(([k, f]) => <tr key={k} className="border-t border-forest-900/10"><th scope="row" className="p-5 text-sm font-semibold text-ink/60">{t(k)}</th>{items.map((p) => <td key={p.id} className="p-5 font-medium">{f(p)}</td>)}</tr>)}</tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
