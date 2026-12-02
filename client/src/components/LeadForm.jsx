import { useCallback, useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Download, Loader2, RefreshCw } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { leadSource, track } from '../lib/util';
import { Modal } from './ui';
import { useI18n, useT } from '../i18n';

const LEAD_TYPE = { buy: 'enquiry', rent: 'rental', lease: 'lease', plantation: 'investment', project: 'enquiry', general: 'contact' };
export const CTA = { buy: 'Enquire now', rent: 'Enquire for rental', lease: 'Enquire about lease', plantation: 'Explore investment opportunity', project: 'Enquire now', general: 'Enquire now' };
const itemType = (item) => (!item ? '' : item.id?.startsWith('PL') ? 'plantation' : item.id?.startsWith('PR') ? 'project' : 'property');

function Consent({ checked, onChange }) {
  const t = useT();
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm text-ink/70">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 rounded accent-forest-700" />
      <span>{t('I agree to be contacted by call, WhatsApp, SMS or email about this enquiry, as described in the')} <Link to="/privacy-policy" className="underline" target="_blank">{t('privacy policy')}</Link>.</span>
    </label>
  );
}

// The hidden "website" field is a spam trap: people never see it, bots fill it in.
const Trap = ({ value, onChange }) => (
  <div className="absolute -left-[9999px]" aria-hidden="true"><label>Website<input tabIndex={-1} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} /></label></div>
);

/**
 * CAPTCHA: a small sum shown as a picture. Signed-in users are not asked.
 * Usage: const cap = useCaptcha();  → put {cap.node} in the form, spread {...cap.fields} into the request,
 * and call cap.refresh() if the request fails (each sum can be used once).
 */
export function useCaptcha() {
  const { user } = useApp();
  const [c, setC] = useState(null);
  const [answer, setAnswer] = useState('');
  const id = useId();
  const t = useT();
  const refresh = useCallback(() => { setAnswer(''); api('/captcha').then(setC).catch(() => setC(null)); }, []);
  useEffect(() => { if (!user) refresh(); }, [user, refresh]);
  const node = user ? null : (
    <div>
      <label className="label" htmlFor={id}>{t('Quick check: what is the answer?')}</label>
      <div className="flex items-center gap-2">
        {c ? <img src={c.image} alt={t('A simple sum to solve')} width={150} height={48} className="h-12 w-[150px] shrink-0 rounded-xl" /> : <span className="skeleton h-12 w-[150px] shrink-0" />}
        <input id={id} className="field !w-24" inputMode="numeric" pattern="-?[0-9]{1,3}" required autoComplete="off" placeholder={t('Answer')} data-testid="captcha-answer" value={answer} onChange={(e) => setAnswer(e.target.value)} />
        <button type="button" onClick={refresh} aria-label={t('Show a different sum')} className="rounded-full bg-forest-900/10 p-2.5 text-forest-900 transition hover:rotate-180 hover:bg-forest-900 hover:text-white"><RefreshCw size={16} /></button>
      </div>
    </div>
  );
  return { node, refresh, fields: user ? {} : { captchaToken: c?.token || '', captchaAnswer: answer } };
}

function Done({ title, text, children }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} className="py-6 text-center">
      <motion.div initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.1 }} className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-forest-700 text-white"><CheckCircle2 size={34} /></motion.div>
      <h4 className="mt-4 text-2xl font-bold text-forest-950">{title}</h4>
      <p className="mx-auto mt-2 max-w-sm text-ink/65">{text}</p>
      {children}
    </motion.div>
  );
}

function useForm(initial) {
  const { user } = useApp();
  const [v, setV] = useState({ name: user?.name || '', phone: user?.phone || '', email: user?.email || '', message: '', consent: false, website: '', ...initial });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const bind = (k) => ({ value: v[k], onChange: (e) => setV((s) => ({ ...s, [k]: e.target.value })) });
  return { v, setV, bind, busy, setBusy, error, setError, done, setDone };
}

const INVEST_RANGES = ['Under ₹5 lakh', '₹5–10 lakh', '₹10–25 lakh', '₹25–50 lakh', 'Above ₹50 lakh']; // values stay in English for the team; labels are translated

/** kind: buy | rent | lease | plantation | project | general.  type overrides the lead type (brochure, floorplan, callback). */
export function LeadForm({ kind = 'general', item, type, submitLabel = 'Send enquiry', dark = false, onDone, plantations }) {
  const { toast } = useApp();
  const t = useT();
  const f = useForm({ investmentRange: '', preferredLocation: '', preferredPlantation: item?.name || '' });
  const invest = kind === 'plantation';
  const leadType = type || LEAD_TYPE[kind];
  const cap = useCaptcha();

  async function submit(e) {
    e.preventDefault();
    f.setError('');
    if (!f.v.consent) return f.setError(t('Please tick the consent box so we can contact you.'));
    f.setBusy(true);
    try {
      const res = await api('/leads', { method: 'POST', body: {
        type: leadType, name: f.v.name, phone: f.v.phone, email: f.v.email, message: f.v.message, consent: true, website: f.v.website, ...cap.fields,
        source: leadSource(), itemType: itemType(item), itemId: item?.id || '', itemTitle: item?.title || item?.name || '',
        extra: invest ? { investmentRange: f.v.investmentRange, preferredLocation: f.v.preferredLocation, preferredPlantation: f.v.preferredPlantation } : {},
      } });
      track({ investment: 'investment_enquiry', brochure: 'brochure_download', floorplan: 'floorplan_download' }[leadType] || 'enquiry', { item: item?.id || '', kind });
      f.setDone(res);
      onDone?.(res);
      if (res.downloadUrl) window.location.assign(res.downloadUrl);
    } catch (err) { f.setError(err.message); toast(err.message, 'warn'); cap.refresh(); } finally { f.setBusy(false); }
  }

  if (f.done) {
    return (
      <Done title={leadType === 'brochure' ? t('Your brochure is downloading') : t('Enquiry sent')} text={t('Reference {id}. Our team will call you during working hours.', { id: f.done.id })}>
        {f.done.downloadUrl && <a href={f.done.downloadUrl} className="btn-dark mt-5"><Download size={17} />{t('Download again')}</a>}
      </Done>
    );
  }
  const lab = dark ? 'label !text-white/80' : 'label';
  return (
    <form onSubmit={submit} className="relative grid gap-4" noValidate={false}>
      <Trap value={f.v.website} onChange={(x) => f.setV((s) => ({ ...s, website: x }))} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className={lab} htmlFor={`n-${leadType}`}>{t('Name')}</label><input id={`n-${leadType}`} className="field" required minLength={2} maxLength={80} autoComplete="name" placeholder={t('Your full name')} {...f.bind('name')} /></div>
        <div><label className={lab} htmlFor={`p-${leadType}`}>{t('Mobile number')}</label><input id={`p-${leadType}`} className="field" required type="tel" inputMode="tel" pattern="\+?[0-9][0-9\s\-]{8,15}" autoComplete="tel" placeholder="98765 43210" {...f.bind('phone')} /></div>
      </div>
      <div><label className={lab} htmlFor={`e-${leadType}`}>{leadType === 'brochure' ? t('Email') : t('Email (optional)')}</label><input id={`e-${leadType}`} className="field" type="email" required={leadType === 'brochure'} autoComplete="email" placeholder="you@example.com" {...f.bind('email')} /></div>
      {invest && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className={lab}>{t('Investment range')}</label><select className="field" {...f.bind('investmentRange')}><option value="">{t('Choose a range')}</option>{INVEST_RANGES.map((r) => <option key={r} value={r}>{t(r)}</option>)}</select></div>
            <div><label className={lab}>{t('Preferred location')}</label><input className="field" placeholder={t('District or state')} maxLength={80} {...f.bind('preferredLocation')} /></div>
          </div>
          <div><label className={lab}>{t('Preferred plantation')}</label>
            {plantations ? <select className="field" {...f.bind('preferredPlantation')}><option value="">{t('No preference')}</option>{plantations.map((p) => <option key={p.id}>{p.name}</option>)}</select>
              : <input className="field" placeholder={t('Mango, sandalwood, coffee…')} maxLength={80} {...f.bind('preferredPlantation')} />}
          </div>
        </>
      )}
      {leadType !== 'brochure' && <div><label className={lab}>{t('Message (optional)')}</label><textarea className="field min-h-24" maxLength={1000} placeholder={t('Anything we should know before we call?')} {...f.bind('message')} /></div>}
      {cap.node}
      <div className={dark ? '[&_span]:!text-white/70' : ''}><Consent checked={f.v.consent} onChange={(c) => f.setV((s) => ({ ...s, consent: c }))} /></div>
      <AnimatePresence>{f.error && <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} role="alert" className="rounded-xl bg-clay/10 px-4 py-2.5 text-sm font-medium text-clay">{f.error}</motion.p>}</AnimatePresence>
      <button className="btn-gold w-full" disabled={f.busy}>{f.busy ? <Loader2 className="animate-spin" size={18} /> : null}{leadType === 'brochure' ? t('Download brochure') : t(submitLabel)}</button>
      {invest && <p className={`text-xs ${dark ? 'text-white/50' : 'text-ink/50'}`}>{t('Plantation projects carry risk. Profit share depends on actual revenue and expenses and is not guaranteed.')}</p>}
    </form>
  );
}

// Site visits: the customer picks a day, then one of the open time slots for this listing.
// The server re-checks the slot when the request arrives, so a slot taken meanwhile is refused.
const dayLabel = (d, lang = 'en') => new Date(`${d}T00:00:00Z`).toLocaleDateString({ hi: 'hi-IN', te: 'te-IN' }[lang] || 'en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export function VisitForm({ item }) {
  const { toast } = useApp();
  const { t, lang } = useI18n();
  const f = useForm({ date: '', time: '', visitors: 2 });
  const cap = useCaptcha();
  const [av, setAv] = useState(null);
  const loadSlots = useCallback(() => api(`/visits/slots?itemId=${encodeURIComponent(item?.id || '')}&days=30`).then(setAv).catch(() => setAv({ enabled: false, days: [] })), [item?.id]);
  useEffect(() => { loadSlots(); }, [loadSlots]);
  const days = (av?.days || []).filter((d) => d.slots.some((s) => s.available));
  const day = days.find((d) => d.date === f.v.date);
  useEffect(() => { if (av?.enabled && !f.v.date && days[0]) f.setV((s) => ({ ...s, date: days[0].date })); }, [av]); // eslint-disable-line
  async function submit(e) {
    e.preventDefault();
    f.setError('');
    if (!f.v.consent) return f.setError(t('Please tick the consent box so we can confirm your visit.'));
    if (av?.enabled && (!f.v.date || !f.v.time)) return f.setError(t('Please pick a day and a time.'));
    f.setBusy(true);
    try {
      const res = await api('/visits', { method: 'POST', body: { ...f.v, ...cap.fields, consent: true, itemId: item?.id || '', itemTitle: item?.title || item?.name || '', itemType: itemType(item) } });
      track('site_visit', { item: item?.id || '' });
      f.setDone(res);
    } catch (err) {
      f.setError(err.message); toast(err.message, 'warn'); cap.refresh();
      if (err.code === 'SLOT_FULL') { f.setV((s) => ({ ...s, time: '' })); loadSlots(); }
    } finally { f.setBusy(false); }
  }
  if (f.done) return <Done title={t('Visit requested')} text={t('Reference {id}. Requested for {day} at {time}. We will call to confirm.', { id: f.done.id, day: dayLabel(f.v.date, lang), time: f.v.time })} />;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <form onSubmit={submit} className="relative grid gap-4">
      <Trap value={f.v.website} onChange={(x) => f.setV((s) => ({ ...s, website: x }))} />
      {item && <div className="rounded-xl bg-forest-900/5 px-4 py-3 text-sm"><span className="text-ink/60">{t('Visiting:')} </span><b>{item.title || item.name}</b></div>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label">{t('Name')}</label><input className="field" required minLength={2} autoComplete="name" {...f.bind('name')} /></div>
        <div><label className="label">{t('Mobile number')}</label><input className="field" required type="tel" pattern="\+?[0-9][0-9\s\-]{8,15}" autoComplete="tel" {...f.bind('phone')} /></div>
      </div>
      <div><label className="label">{t('Email (optional)')}</label><input className="field" type="email" autoComplete="email" {...f.bind('email')} /></div>
      {!av ? <div className="skeleton h-24" /> : av.enabled ? (
        <div data-testid="visit-slots" className="min-w-0">
          <span className="label">{t('Pick a day')}</span>
          {days.length === 0 ? <p className="rounded-xl bg-paper px-4 py-3 text-sm text-ink/65">{t('No visit slots are open in the next few weeks. Please call us to arrange a visit.')}</p> : (
            <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label={t('Visit day')}>
              {days.map((d) => <button type="button" role="radio" aria-checked={f.v.date === d.date} key={d.date} data-date={d.date} onClick={() => f.setV((s) => ({ ...s, date: d.date, time: '' }))} className={`shrink-0 rounded-xl border px-3 py-2 text-sm font-semibold ${f.v.date === d.date ? 'border-forest-900 bg-forest-900 text-white' : 'border-forest-900/15 bg-white'}`}>{dayLabel(d.date, lang)}</button>)}
            </div>
          )}
          {day && (<>
            <span className="label mt-3">{t('Pick a time')}</span>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={t('Visit time')}>
              {day.slots.map((s) => <button type="button" role="radio" aria-checked={f.v.time === s.time} key={s.time} data-time={s.time} disabled={!s.available} onClick={() => f.setV((v) => ({ ...v, time: s.time }))} className={`rounded-xl border px-2 py-2 text-sm font-semibold ${f.v.time === s.time ? 'border-forest-900 bg-forest-900 text-white' : s.available ? 'border-forest-900/15 bg-white' : 'cursor-not-allowed border-transparent bg-paper text-ink/35 line-through'}`}>{s.time}<span className="block text-[11px] font-normal opacity-70">{s.available ? t('{n} left', { n: s.remaining }) : t('Full')}</span></button>)}
            </div>
          </>)}
          <p className="mt-2 text-xs text-ink/50">{t('Times are in {zone}. Book at least {hours} hours ahead. Up to {n} visitors.', { zone: av.timeZone === 'Asia/Kolkata' ? t('India Standard Time') : av.timeZone, hours: av.minNoticeHours, n: av.maxVisitors })}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">{t('Preferred date')}</label><input className="field" type="date" required min={today} {...f.bind('date')} /></div>
          <div><label className="label">{t('Preferred time')}</label><input className="field" type="time" required {...f.bind('time')} /></div>
        </div>
      )}
      <div className="sm:w-40"><label className="label" htmlFor="visit-visitors">{t('Visitors')}</label><input id="visit-visitors" className="field" type="number" min={1} max={av?.maxVisitors || 20} {...f.bind('visitors')} /></div>
      <div><label className="label">{t('Message (optional)')}</label><textarea className="field min-h-20" maxLength={600} placeholder={t('Pickup needed, questions for the owner…')} {...f.bind('message')} /></div>
      {cap.node}
      <Consent checked={f.v.consent} onChange={(c) => f.setV((s) => ({ ...s, consent: c }))} />
      {f.error && <p role="alert" className="rounded-xl bg-clay/10 px-4 py-2.5 text-sm font-medium text-clay">{f.error}</p>}
      <button className="btn-gold w-full" disabled={f.busy}>{f.busy && <Loader2 className="animate-spin" size={18} />}{t('Request site visit')}</button>
    </form>
  );
}

// One place that renders whichever pop-up form was requested from anywhere in the site.
export function GlobalModals() {
  const { modal, closeModal } = useApp();
  const t = useT();
  const kind = modal?.type || 'general';
  const titles = { enquiry: t(CTA[kind]), visit: t('Schedule a site visit'), brochure: t('Download brochure'), floorplan: t('Get the floor plan') };
  return (
    <Modal open={!!modal} onClose={closeModal} title={modal ? titles[modal.kind] : ''}>
      {modal?.kind === 'enquiry' && <>{modal.item && <p className="-mt-2 mb-5 text-sm text-ink/60">{t('About:')} <b className="text-ink">{modal.item.title || modal.item.name}</b></p>}<LeadForm key={modal.item?.id} kind={kind} item={modal.item} /></>}
      {modal?.kind === 'visit' && <VisitForm item={modal.item} />}
      {modal?.kind === 'brochure' && <><p className="-mt-2 mb-5 text-sm text-ink/60">{t('Tell us where to reach you and the brochure downloads straight away:')} <b className="text-ink">{modal.item?.name}</b></p><LeadForm kind="project" type="brochure" item={modal.item} /></>}
      {modal?.kind === 'floorplan' && <><p className="-mt-2 mb-5 text-sm text-ink/60">{t('We will send the detailed floor plan for:')} <b className="text-ink">{modal.item?.title || modal.item?.name}</b></p><LeadForm kind="project" type="floorplan" item={modal.item} submitLabel="Send me the floor plan" /></>}
    </Modal>
  );
}
