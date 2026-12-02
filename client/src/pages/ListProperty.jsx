import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, CheckCircle2, FileText, ImagePlus, Loader2, Lock, X } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { track } from '../lib/util';
import { ease, PageHero, Reveal, useSeo } from '../components/ui';
import { useCaptcha } from '../components/LeadForm';
import { useT } from '../i18n';

const STEPS = ['Your details', 'The property', 'Photos and documents'];
const CATS = ['Apartment', 'House', 'Villa', 'Plot', 'Commercial', 'Land'];
const PRICE_LABEL = { buy: 'Expected sale price (₹)', rent: 'Expected monthly rent (₹)', lease: 'Expected lease amount per year (₹)' };

export default function ListProperty() {
  const t = useT();
  useSeo(t('List your property for sale, rent or lease'), t('Owners can submit a house, plot or land for sale, rent or lease. Listings go live after verification.'));
  const { user, toast } = useApp();
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [v, setV] = useState({ name: user?.name || '', phone: user?.phone || '', email: user?.email || '', listingType: 'buy', category: 'Apartment', title: '', location: '', city: '', areaName: '', district: '', state: '', pin: '', area: '', areaUnit: 'sq ft', expectedPrice: '', description: '', ownership: '', consent: false, website: '',
    builtUpArea: '', bedrooms: '', bathrooms: '', parking: '', furnishing: '', availableFrom: '', deposit: '', maintenance: '', leaseDuration: '', tenantPref: '', leasePeriod: '', advance: '', intendedUse: '', water: '', electricity: '', road: '', soil: '' });
  const [images, setImages] = useState([]);
  const [docs, setDocs] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const cap = useCaptcha();
  // The account may finish loading after the form appears (e.g. opening this page directly):
  // fill in contact fields the owner has not typed yet.
  useEffect(() => { if (user) setV((s) => ({ ...s, name: s.name || user.name || '', phone: s.phone || user.phone || '', email: s.email || user.email || '' })); }, [user]);
  const bind = (k) => ({ value: v[k], onChange: (e) => setV((s) => ({ ...s, [k]: e.target.value })) });

  const addFiles = (list, cur, set, max, types, label) => {
    const ok = [...list].filter((f) => types.includes(f.type) && f.size <= 8 * 1024 * 1024);
    if (ok.length < list.length) toast(t('Some files were skipped. {label} must be under 8 MB.', { label: t(label) }), 'warn');
    set([...cur, ...ok].slice(0, max));
  };

  function next(e) {
    e.preventDefault();
    setError('');
    if (step < 2) { setDir(1); setStep(step + 1); window.scrollTo({ top: document.getElementById('list-form').offsetTop - 100, behavior: 'smooth' }); return; }
    submit();
  }
  async function submit() {
    if (!v.consent) return setError(t('Please confirm that you are the owner or authorised to list this property.'));
    // "17.4401, 78.3489" -> lat / lng (optional)
    const { pin, ...rest } = v;
    let coords = {};
    if (pin.trim()) {
      const m = pin.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
      if (!m) { setDir(-1); setStep(1); return setError(t('Map pin: paste it as latitude, longitude — for example 17.4401, 78.3489 — or leave it empty.')); }
      coords = { lat: m[1], lng: m[2] };
    }
    setBusy(true);
    try {
      const fd = new FormData();
      Object.entries({ ...rest, ...coords, ...cap.fields }).forEach(([k, val]) => { if (val !== '' && val !== undefined) fd.append(k, val); });
      images.forEach((f) => fd.append('images', f));
      docs.forEach((f) => fd.append('documents', f));
      const res = await api('/submissions', { method: 'POST', form: fd });
      track('listing_submission', { type: v.listingType });
      setDone(res);
    } catch (err) { setError(err.message); cap.refresh(); } finally { setBusy(false); }
  }

  return (
    <>
      <PageHero title={t('List your property')} text={t('Selling, renting out or leasing land? Send us the details. Your listing goes live once our team has verified it.')} image="/img/p20.webp" crumbs={[{ name: t('nav.list') }]} />
      <section className="wrap grid gap-12 py-14 lg:grid-cols-[1fr_22rem] lg:py-20">
        <div id="list-form" className="card p-6 sm:p-10">
          {done ? (
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="py-10 text-center">
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 12 }} className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-forest-700 text-white"><CheckCircle2 size={42} /></motion.div>
              <h2 className="mt-5 text-3xl font-extrabold text-forest-950">{t('Property submitted')}</h2>
              <p className="mx-auto mt-3 max-w-md text-ink/65">{t('Reference')} <b data-testid="submission-ref">{done.id}</b>. {t('Status:')} <b>{t('pending approval')}</b>. {t('We will call you to verify the details, and the listing is published after an administrator approves it.')}</p>
              {v.email && <p className="mx-auto mt-2 max-w-md text-sm text-ink/55">A confirmation has been sent to {v.email}.</p>}
              <p className="mx-auto mt-2 max-w-md text-sm text-ink/55">{t('Your documents are kept private for our verification team and are never shown on the website.')}</p>
              <div className="mt-7 flex justify-center gap-3"><Link to="/" className="btn-dark">{t('Back to home')}</Link>{user && <Link to="/account" className="btn-line">{t('Track status')}</Link>}</div>
            </motion.div>
          ) : (
            <form onSubmit={next}>
              <ol className="mb-10 flex items-center gap-2">
                {STEPS.map((s, i) => (
                  <li key={s} className="flex flex-1 items-center gap-3">
                    <motion.span animate={{ backgroundColor: i <= step ? '#0F2E22' : '#E0E8D5', color: i <= step ? '#F2A900' : '#10201A' }} className="grid h-10 w-10 shrink-0 place-items-center rounded-full font-display font-bold">{i < step ? <CheckCircle2 size={18} /> : i + 1}</motion.span>
                    <span className={`hidden text-sm font-semibold sm:block ${i === step ? 'text-forest-950' : 'text-ink/50'}`}>{t(s)}</span>
                    {i < 2 && <span className="h-0.5 flex-1 overflow-hidden rounded bg-paper-dark"><motion.span className="block h-full bg-forest-900" animate={{ width: i < step ? '100%' : '0%' }} transition={{ duration: 0.5 }} /></span>}
                  </li>
                ))}
              </ol>
              <div className="absolute -left-[9999px]" aria-hidden><input tabIndex={-1} autoComplete="off" {...bind('website')} /></div>
              <AnimatePresence mode="wait" custom={dir}>
                <motion.div key={step} custom={dir} initial={{ opacity: 0, x: dir * 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: dir * -40 }} transition={{ duration: 0.35, ease }} className="grid gap-5">
                  {step === 0 && (<>
                    <h2 className="text-2xl font-bold text-forest-950">{t('Who should we contact?')}</h2>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div><label className="label">{t('Name')}</label><input className="field" required minLength={2} autoComplete="name" {...bind('name')} /></div>
                      <div><label className="label">{t('Mobile number')}</label><input className="field" required type="tel" pattern="\+?[0-9][0-9\s\-]{8,15}" autoComplete="tel" placeholder="98765 43210" {...bind('phone')} /></div>
                    </div>
                    <div><label className="label">{t('Email')}</label><input className="field" type="email" autoComplete="email" placeholder={t('you@example.com')} {...bind('email')} /></div>
                  </>)}
                  {step === 1 && (<>
                    <h2 className="text-2xl font-bold text-forest-950">{t('Tell us about the property')}</h2>
                    <div><span className="label">{t('I want to')}</span>
                      <div className="grid grid-cols-3 gap-2">{[['buy', 'Sell'], ['rent', 'Rent out'], ['lease', 'Lease out']].map(([k, l]) => <button type="button" key={k} data-listing-type={k} onClick={() => setV((s) => ({ ...s, listingType: k, ...(k === 'lease' ? { category: 'Land', areaUnit: 'acres' } : {}) }))} className={`rounded-2xl border-2 py-3 font-semibold transition ${v.listingType === k ? 'border-forest-900 bg-forest-900 text-white' : 'border-forest-900/15 hover:border-forest-900/50'}`}>{t(l)}</button>)}</div>
                    </div>
                    <div><label className="label" htmlFor="lp-title">{t('Listing title (optional)')}</label><input id="lp-title" className="field" maxLength={140} placeholder={t('e.g. Fully furnished 2 BHK near Madhapur lake')} {...bind('title')} /><p className="mt-1 text-xs text-ink/50">{t('Leave empty and we will use the type and locality, for example “2 BHK Apartment for rent in Madhapur”.')}</p></div>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <div><label className="label">{t('Property type')}</label><select className="field" {...bind('category')}>{CATS.map((c) => <option key={c} value={c}>{t(c)}</option>)}</select></div>
                      <div><label className="label">{t('City')}</label><input className="field" required maxLength={60} placeholder={t('Hyderabad')} {...bind('city')} /></div>
                    </div>
                    <div><label className="label">{t('Full address')}</label><input className="field" required maxLength={160} placeholder={t('Door / plot no., street, landmark, village or survey number')} {...bind('location')} /></div>
                    <div className="grid gap-5 sm:grid-cols-3">
                      <div><label className="label" htmlFor="lp-areaName">{t('Locality / area')}</label><input id="lp-areaName" className="field" maxLength={80} placeholder={t('Gachibowli')} {...bind('areaName')} /></div>
                      <div><label className="label" htmlFor="lp-district">{t('District')}</label><input id="lp-district" className="field" maxLength={60} placeholder={t('Rangareddy')} {...bind('district')} /></div>
                      <div><label className="label" htmlFor="lp-state">{t('State')}</label><input id="lp-state" className="field" maxLength={60} placeholder={t('Telangana')} {...bind('state')} /></div>
                    </div>
                    <div><label className="label" htmlFor="lp-pin">{t('Map pin (optional)')}</label><input id="lp-pin" className="field" maxLength={40} placeholder="17.4401, 78.3489" {...bind('pin')} /><p className="mt-1 text-xs text-ink/50">{t('In Google Maps, right-click the property and click the numbers at the top of the menu to copy them, then paste here.')}</p></div>
                    <div className="grid gap-5 sm:grid-cols-3">
                      <div><label className="label">{t('Property area')}</label><input className="field" required type="number" min={0} step="any" {...bind('area')} /></div>
                      <div><label className="label">{t('Unit')}</label><select className="field" {...bind('areaUnit')}>{['sq ft', 'sq yd', 'acres'].map((u) => <option key={u} value={u}>{t(u)}</option>)}</select></div>
                      <div><label className="label">{t(PRICE_LABEL[v.listingType])}</label><input className="field" required type="number" min={0} {...bind('expectedPrice')} /></div>
                    </div>
                    {v.listingType !== 'lease' && (
                      <div className="grid gap-5 sm:grid-cols-3">
                        <div><label className="label" htmlFor="lp-builtUpArea">{t('Built-up area (sq ft)')}</label><input id="lp-builtUpArea" className="field" type="number" min={0} {...bind('builtUpArea')} /></div>
                        <div><label className="label" htmlFor="lp-bedrooms">{t('Bedrooms')}</label><input id="lp-bedrooms" className="field" type="number" min={0} max={50} {...bind('bedrooms')} /></div>
                        <div><label className="label" htmlFor="lp-bathrooms">{t('Bathrooms')}</label><input id="lp-bathrooms" className="field" type="number" min={0} max={50} {...bind('bathrooms')} /></div>
                        <div><label className="label" htmlFor="lp-parking">{t('Parking spaces')}</label><input id="lp-parking" className="field" type="number" min={0} max={50} {...bind('parking')} /></div>
                        <div><label className="label" htmlFor="lp-furnishing">{t('Furnishing')}</label><select id="lp-furnishing" className="field" {...bind('furnishing')}><option value="">{t('Not specified')}</option><option>{t('Fully furnished')}</option><option>{t('Semi-furnished')}</option><option>{t('Unfurnished')}</option></select></div>
                        <div><label className="label" htmlFor="lp-availableFrom">{t('Available from')}</label><input id="lp-availableFrom" className="field" maxLength={60} placeholder={t('Immediately')} {...bind('availableFrom')} /></div>
                      </div>
                    )}
                    {v.listingType === 'rent' && (
                      <div className="grid gap-5 sm:grid-cols-2">
                        <div><label className="label" htmlFor="lp-deposit">{t('Security deposit (₹)')}</label><input id="lp-deposit" className="field" type="number" min={0} {...bind('deposit')} /></div>
                        <div><label className="label" htmlFor="lp-maintenance">{t('Maintenance per month (₹)')}</label><input id="lp-maintenance" className="field" type="number" min={0} {...bind('maintenance')} /></div>
                        <div><label className="label" htmlFor="lp-leaseDuration">{t('Lease duration')}</label><input id="lp-leaseDuration" className="field" maxLength={120} placeholder={t('11 months, renewable')} {...bind('leaseDuration')} /></div>
                        <div><label className="label" htmlFor="lp-tenantPref">{t('Tenant requirements')}</label><input id="lp-tenantPref" className="field" maxLength={200} placeholder={t('Family or working professionals')} {...bind('tenantPref')} /></div>
                      </div>
                    )}
                    {v.listingType === 'lease' && (
                      <div className="grid gap-5 sm:grid-cols-2">
                        <div><label className="label" htmlFor="lp-leasePeriod">{t('Lease period')}</label><input id="lp-leasePeriod" className="field" maxLength={120} placeholder={t('5 to 10 years')} {...bind('leasePeriod')} /></div>
                        <div><label className="label" htmlFor="lp-advance">{t('Advance / deposit (₹)')}</label><input id="lp-advance" className="field" type="number" min={0} {...bind('advance')} /></div>
                        <div className="sm:col-span-2"><label className="label" htmlFor="lp-intendedUse">{t('Intended use')}</label><input id="lp-intendedUse" className="field" maxLength={200} placeholder={t('Agriculture, plantation, warehousing…')} {...bind('intendedUse')} /></div>
                        <div><label className="label" htmlFor="lp-water">{t('Water availability')}</label><input id="lp-water" className="field" maxLength={120} placeholder={t('Borewell, canal')} {...bind('water')} /></div>
                        <div><label className="label" htmlFor="lp-electricity">{t('Electricity')}</label><input id="lp-electricity" className="field" maxLength={120} placeholder={t('3-phase connection')} {...bind('electricity')} /></div>
                        <div><label className="label" htmlFor="lp-road">{t('Road connectivity')}</label><input id="lp-road" className="field" maxLength={120} placeholder={t('On a tar road')} {...bind('road')} /></div>
                        <div><label className="label" htmlFor="lp-soil">{t('Soil / land information')}</label><input id="lp-soil" className="field" maxLength={120} placeholder={t('Red loamy soil')} {...bind('soil')} /></div>
                      </div>
                    )}
                    <div><label className="label">{t('Description')}</label><textarea className="field min-h-32" required maxLength={2000} placeholder={t('Facing, age of the building, water source, road access, anything a buyer or tenant should know')} {...bind('description')} /></div>
                  </>)}
                  {step === 2 && (<>
                    <h2 className="text-2xl font-bold text-forest-950">{t('Add photos and proof of ownership')}</h2>
                    <div><span className="label">{t('Photos (up to 8 — JPG, PNG or WebP)')}</span>
                      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                        {images.map((f, i) => <div key={f.name + i} className="group relative aspect-square overflow-hidden rounded-2xl"><img src={URL.createObjectURL(f)} alt="" className="h-full w-full object-cover" /><button type="button" aria-label={`Remove ${f.name}`} onClick={() => setImages(images.filter((_, n) => n !== i))} className="absolute right-1.5 top-1.5 rounded-full bg-forest-950/80 p-1 text-white"><X size={14} /></button></div>)}
                        {images.length < 8 && <label className="grid aspect-square cursor-pointer place-items-center rounded-2xl border-2 border-dashed border-forest-900/25 text-forest-700 transition hover:border-forest-900 hover:bg-forest-900/5"><ImagePlus /><input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => { addFiles(e.target.files, images, setImages, 8, ['image/jpeg', 'image/png', 'image/webp'], 'Photos'); e.target.value = ''; }} /></label>}
                      </div>
                    </div>
                    <div><span className="label">{t('Documents (up to 5 — PDF, JPG or PNG)')}</span>
                      <ul className="space-y-2">{docs.map((f, i) => <li key={f.name + i} className="flex items-center gap-3 rounded-xl bg-paper px-4 py-2.5 text-sm"><FileText size={16} className="text-forest-700" /><span className="flex-1 truncate">{f.name}</span><button type="button" aria-label={`Remove ${f.name}`} onClick={() => setDocs(docs.filter((_, n) => n !== i))}><X size={15} /></button></li>)}</ul>
                      {docs.length < 5 && <label className="btn-line mt-2 cursor-pointer !py-2.5 text-sm"><FileText size={16} />{t('Add a document')}<input type="file" accept="application/pdf,image/jpeg,image/png" multiple className="sr-only" onChange={(e) => { addFiles(e.target.files, docs, setDocs, 5, ['application/pdf', 'image/jpeg', 'image/png'], 'Documents'); e.target.value = ''; }} /></label>}
                      <p className="mt-2 flex items-center gap-2 text-xs text-ink/55"><Lock size={13} />{t('Documents are stored privately and are visible only to our verification team. They are never shown on the website.')}</p>
                    </div>
                    <div><label className="label">{t('Ownership details')}</label><textarea className="field min-h-20" maxLength={400} placeholder={t('Sole owner, joint owners, power of attorney holder, survey / door number')} {...bind('ownership')} /></div>
                    {cap.node}
                    <label className="flex cursor-pointer items-start gap-3 text-sm text-ink/70"><input type="checkbox" className="mt-1 h-4 w-4 accent-forest-700" checked={v.consent} onChange={(e) => setV((s) => ({ ...s, consent: e.target.checked }))} /><span>{t('I am the owner or authorised to list this property, and I agree to be contacted about it. I accept the')} <Link to="/terms" target="_blank" className="underline">{t('terms')}</Link>.</span></label>
                  </>)}
                </motion.div>
              </AnimatePresence>
              {error && <p role="alert" className="mt-5 rounded-xl bg-clay/10 px-4 py-2.5 text-sm font-medium text-clay">{error}</p>}
              <div className="mt-8 flex justify-between gap-3">
                <button type="button" className={`btn-line ${step === 0 ? 'invisible' : ''}`} onClick={() => { setDir(-1); setStep(step - 1); }}><ArrowLeft size={16} />{t('Back')}</button>
                <button className="btn-gold" disabled={busy}>{busy && <Loader2 size={18} className="animate-spin" />}{step < 2 ? <>{t('Continue')}<ArrowRight size={16} /></> : t('Submit property')}</button>
              </div>
            </form>
          )}
        </div>
        <aside>
          <Reveal className="rounded-3xl bg-forest-900 p-7 text-white">
            <h2 className="text-2xl font-bold">{t('What happens next')}</h2>
            <ol className="mt-6 space-y-5">{['Submit property', 'Verification call and document check', 'Administrator approval', 'Listing goes live', 'You receive enquiries', 'Deal'].map((s, i) => <li key={s} className="flex gap-4"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-marigold font-display text-sm font-bold text-forest-950">{i + 1}</span><span className="pt-1 font-medium">{t(s)}</span></li>)}</ol>
          </Reveal>
        </aside>
      </section>
    </>
  );
}
