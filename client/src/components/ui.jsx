import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useInView, useReducedMotion } from 'framer-motion';
import { Check, ChevronRight, Copy, MapPin, MessageCircle, Phone, X } from 'lucide-react';
import { useApp } from '../lib/store';
import { useT } from '../i18n';
import { hasWhatsApp, srcSet, track, waLink } from '../lib/util';

export const ease = [0.22, 1, 0.36, 1];

// Fades and lifts content into place the first time it scrolls into view.
export function Reveal({ children, delay = 0, y = 28, className = '', as = 'div' }) {
  const reduce = useReducedMotion();
  const M = motion[as] || motion.div;
  return (
    <M className={className} initial={reduce ? false : { opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.7, delay, ease }}>
      {children}
    </M>
  );
}

export function SectionHead({ title, text, action, light = false }) {
  return (
    <Reveal className="mb-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 className={`h-sec ${light ? '!text-white' : ''}`}>{title}</h2>
        {text && <p className={`lead mt-3 ${light ? '!text-white/70' : ''}`}>{text}</p>}
      </div>
      {action}
    </Reveal>
  );
}

// Sets the browser tab title, description and canonical link for the current page.
export function useSeo(title, description) {
  const { settings } = useApp();
  useEffect(() => {
    if (!title) return;
    const name = settings.siteName || 'TerraVana';
    document.title = `${title} | ${name}`;
    const set = (sel, attr, val) => { const el = document.head.querySelector(sel); if (el && val) el.setAttribute(attr, val); };
    set('meta[name="description"]', 'content', description);
    set('meta[property="og:title"]', 'content', `${title} | ${name}`);
    set('meta[property="og:description"]', 'content', description);
    set('link[rel="canonical"]', 'href', window.location.origin + window.location.pathname);
  }, [title, description, settings.siteName]);
}

export function Breadcrumbs({ items, light = false }) {
  const t = useT();
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ name: 'Home', to: '/' }, ...items].map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, ...(it.to ? { item: window.location.origin + it.to } : {}) })) };
  return (
    <nav aria-label="Breadcrumb" className={`flex flex-wrap items-center gap-1 text-sm ${light ? 'text-white/70' : 'text-ink/60'}`}>
      <Link to="/" className="hover:underline">{t('nav.home')}</Link>
      {items.map((it) => (
        <span key={it.name} className="flex items-center gap-1">
          <ChevronRight size={14} aria-hidden />
          {it.to ? <Link to={it.to} className="hover:underline">{it.name}</Link> : <span className={light ? 'text-white' : 'text-ink'} aria-current="page">{it.name}</span>}
        </span>
      ))}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
    </nav>
  );
}

export function PageHero({ title, text, image = '/img/p14.webp', crumbs, children }) {
  return (
    <section className="relative overflow-hidden bg-forest-950 pt-32 pb-14 text-white sm:pt-40 sm:pb-20">
      <motion.img src={image} srcSet={srcSet(image)} sizes="100vw" alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" initial={{ scale: 1.12 }} animate={{ scale: 1 }} transition={{ duration: 1.6, ease }} />
      <div className="absolute inset-0 bg-gradient-to-t from-forest-950 via-forest-950/60 to-forest-950/30" />
      <div className="wrap relative">
        {crumbs && <Breadcrumbs items={crumbs} light />}
        <motion.h1 className="mt-4 max-w-4xl text-4xl font-bold leading-[1.02] sm:text-6xl" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease }}>{title}</motion.h1>
        {text && <motion.p className="mt-5 max-w-2xl text-lg text-white/75" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.12, ease }}>{text}</motion.p>}
        {children}
      </div>
    </section>
  );
}

export function Modal({ open, onClose, title, children, wide = false }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex items-end justify-center bg-forest-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.div role="dialog" aria-modal="true" aria-label={title} className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-paper p-6 shadow-lift sm:rounded-3xl sm:p-8 ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ duration: 0.35, ease }}>
            <div className="mb-5 flex items-start justify-between gap-4">
              <h3 className="text-2xl font-bold text-forest-950">{title}</h3>
              <button onClick={onClose} aria-label="Close" className="rounded-full bg-forest-900/10 p-2 transition hover:rotate-90 hover:bg-forest-900 hover:text-white"><X size={18} /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Phones dial straight away. On a computer we show the number with a copy button.
export function CallButton({ className = 'btn-line', label, item }) {
  const { settings, toast } = useApp();
  const t = useT();
  label = label || t('cta.call');
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const tel = `tel:${String(settings.phone || '').replace(/[^\d+]/g, '')}`;
  const touch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  useEffect(() => {
    const off = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, []);
  const fire = () => track('call', { item: item?.id || '' });
  if (touch) return <a href={tel} onClick={fire} className={className}><Phone size={17} />{label}</a>;
  return (
    <span className="relative inline-flex" ref={ref}>
      <button type="button" onClick={() => { setOpen((o) => !o); fire(); }} className={`${className} w-full`} aria-expanded={open}><Phone size={17} />{label}</button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} className="absolute bottom-full left-1/2 z-30 mb-3 w-64 -translate-x-1/2 rounded-2xl bg-forest-950 p-4 text-white shadow-lift">
            <div className="text-xs text-white/60">{t('Call us on')}</div>
            <a href={tel} className="mt-1 block font-display text-xl font-bold">{settings.phone}</a>
            <button type="button" className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20" onClick={() => { navigator.clipboard?.writeText(settings.phone); toast('Number copied'); setOpen(false); }}><Copy size={14} />{t('Copy number')}</button>
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  );
}

export const useHasWhatsApp = () => hasWhatsApp(useApp().settings.whatsapp);

export function WhatsAppButton({ kind = 'general', item, className = 'btn-wa', label }) {
  const { settings } = useApp();
  const t = useT();
  label = label || t('cta.whatsapp');
  if (!hasWhatsApp(settings.whatsapp)) return null;
  return (
    <a href={waLink(settings.whatsapp, kind, item?.title || item?.name)} target="_blank" rel="noopener noreferrer" className={className} onClick={() => track('whatsapp', { item: item?.id || '', kind })}>
      <MessageCircle size={17} />{label}
    </a>
  );
}

// Coordinates count only when both are real numbers and not the 0,0 placeholder.
export const hasCoords = (lat, lng) => Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) && !(Number(lat) === 0 && Number(lng) === 0) && lat !== '' && lng !== '' && lat != null && lng != null;
export const mapsLink = (lat, lng, address) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hasCoords(lat, lng) ? `${Number(lat)},${Number(lng)}` : address || '')}`;

// Keyless Google Maps embed. The address and an "Open in Google Maps" link are always shown below it,
// so the location is still usable if the embed is blocked, slow or offline.
export function MapEmbed({ lat, lng, title, address }) {
  const t = useT();
  const pinned = hasCoords(lat, lng);
  const q = pinned ? `${Number(lat)},${Number(lng)}` : address || title;
  return (
    <div className="overflow-hidden rounded-3xl border border-forest-900/10 bg-white">
      {q ? <iframe title={`Map showing ${title}`} loading="lazy" className="h-80 w-full bg-paper" referrerPolicy="no-referrer-when-downgrade" src={`https://www.google.com/maps?q=${encodeURIComponent(q)}&z=${pinned ? 14 : 13}&output=embed`} />
        : <div className="grid h-40 place-items-center bg-paper text-sm text-ink/55">{t('No location has been added for this listing yet.')}</div>}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3 text-sm text-ink/70">
        <div className="min-w-0">
          <div data-testid="map-address" className="font-medium text-ink/80">{address || title}</div>
          <div className="text-xs text-ink/50">{pinned ? <span className="tabular-nums">{Number(lat).toFixed(4)}°, {Number(lng).toFixed(4)}°</span> : t('Exact pin not added yet — the map shows the address area.')}</div>
        </div>
        {q && <a data-testid="open-in-maps" href={mapsLink(lat, lng, address || title)} target="_blank" rel="noopener noreferrer" className="btn-line shrink-0 !px-4 !py-2 text-sm"><MapPin size={15} />{t('Open in Google Maps')}</a>}
      </div>
    </div>
  );
}

// Counts up from zero when the number scrolls into view.
export function Counter({ to, suffix = '', duration = 1.4 }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const start = performance.now();
    let raf;
    const tick = (t) => { const p = Math.min((t - start) / (duration * 1000), 1); setN(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, to, duration]);
  return <span ref={ref} className="tabular-nums">{n.toLocaleString('en-IN')}{suffix}</span>;
}

export const Tick = ({ children }) => (
  <li className="flex items-start gap-3"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-forest-700 text-white"><Check size={12} strokeWidth={3} /></span><span>{children}</span></li>
);

export function Empty({ title, text, action }) {
  return (
    <div className="rounded-3xl border-2 border-dashed border-forest-900/15 px-6 py-16 text-center">
      <h3 className="text-2xl font-bold text-forest-950">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-ink/60">{text}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export const Loading = () => (
  <div className="wrap grid min-h-screen place-items-center pt-24"><div className="h-10 w-10 animate-spin rounded-full border-4 border-forest-900/15 border-t-marigold" role="status" aria-label="Loading" /></div>
);
