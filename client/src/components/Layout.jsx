import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion';
import { GitCompareArrows, Heart, Mail, MapPin, Menu, MessageCircle, Phone, Send, Sprout, UserRound, X } from 'lucide-react';
import { useApp } from '../lib/store';
import { hasWhatsApp, loadAnalytics, track, waLink } from '../lib/util';
import { ease } from './ui';
import { LanguageSwitcher, useT } from '../i18n';
import ChatWidget from './ChatWidget';

const NAV = [
  ['nav.buy', '/buy'], ['nav.rent', '/rent'], ['nav.lease', '/lease-land'], ['nav.plantation', '/plantation'], ['nav.projects', '/projects'],
  ['nav.investment', '/investment'], ['nav.about', '/about'], ['nav.contact', '/contact'],
];

export function Logo({ light = true }) {
  const { settings } = useApp();
  return (
    <Link to="/" className="group flex items-center gap-2.5" aria-label={`${settings.siteName || 'TerraVana'} home`}>
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-marigold text-forest-950 transition-transform duration-500 group-hover:rotate-[-8deg]">
        <svg viewBox="0 0 64 64" className="h-7 w-7" aria-hidden><path d="M12 46 32 14l20 32" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /><path d="M32 30v22" stroke="#1B5540" strokeWidth="6" strokeLinecap="round" /></svg>
      </span>
      <span className={`font-display text-2xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-forest-950'}`}>{settings.siteName || 'TerraVana'}</span>
    </Link>
  );
}

function Navbar() {
  const { saved, user } = useApp();
  const t = useT();
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const { scrollYProgress } = useScroll();
  const bar = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  useEffect(() => { const on = () => setSolid(window.scrollY > 24); on(); window.addEventListener('scroll', on, { passive: true }); return () => window.removeEventListener('scroll', on); }, []);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [open]);

  return (
    <>
      <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${solid ? 'bg-forest-950/90 py-2.5 shadow-lift backdrop-blur-md' : 'bg-transparent py-4'}`}>
        <div className="wrap flex items-center justify-between gap-4">
          <Logo />
          <nav className="hidden items-center gap-0.5 xl:flex" aria-label="Main">
            {NAV.map(([label, to]) => (
              <NavLink key={to} to={to} className={({ isActive }) => `relative rounded-full px-3 py-2 text-[15px] font-medium transition-colors ${isActive ? 'text-marigold' : 'text-white/85 hover:text-white'}`}>
                {({ isActive }) => (<>{t(label)}{isActive && <motion.span layoutId="nav-dot" className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-marigold" />}</>)}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-1.5">
            <Link to="/saved" className="relative hidden rounded-full p-2.5 text-white/85 transition hover:bg-white/10 hover:text-white sm:block" aria-label={t('Saved properties ({n})', { n: saved.length })}>
              <Heart size={20} />
              {saved.length > 0 && <motion.span key={saved.length} initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-marigold px-1 text-[11px] font-bold text-forest-950">{saved.length}</motion.span>}
            </Link>
            <Link to={user ? (user.role === 'admin' || user.role === 'sales' ? '/admin' : '/account') : '/login'} className="hidden rounded-full p-2.5 text-white/85 transition hover:bg-white/10 hover:text-white sm:block" aria-label={user ? t('nav.account') : t('Sign in')}><UserRound size={20} /></Link>
            <LanguageSwitcher className="hidden sm:flex" />
            <Link to="/list-your-property" className="btn-gold hidden !py-2.5 md:inline-flex">{t('nav.list')}</Link>
            <button className="rounded-full bg-white/10 p-2.5 text-white xl:hidden" onClick={() => setOpen(true)} aria-label={t('nav.openMenu')}><Menu size={22} /></button>
          </div>
        </div>
        <motion.div className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-marigold" style={{ scaleX: bar, opacity: solid ? 1 : 0 }} />
      </header>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-[70] bg-forest-950 text-white xl:hidden" initial={{ clipPath: 'circle(0% at 92% 5%)' }} animate={{ clipPath: 'circle(150% at 92% 5%)' }} exit={{ clipPath: 'circle(0% at 92% 5%)' }} transition={{ duration: 0.6, ease }}>
            <div className="wrap flex items-center justify-between py-4"><Logo /><button onClick={() => setOpen(false)} className="rounded-full bg-white/10 p-2.5" aria-label={t('nav.closeMenu')}><X size={22} /></button></div>
            <nav className="wrap mt-4 flex max-h-[calc(100vh-90px)] flex-col overflow-y-auto pb-10" aria-label="Mobile">
              <LanguageSwitcher className="mb-2" />
              {[['nav.home', '/'], ...NAV, ['nav.list', '/list-your-property'], ['nav.saved', '/saved'], [user ? 'nav.account' : 'nav.login', user ? '/account' : '/login']].map(([label, to], i) => (
                <motion.div key={to} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.12 + i * 0.04, ease }}>
                  <NavLink to={to} end className={({ isActive }) => `block border-b border-white/10 py-3.5 font-display text-2xl font-bold ${isActive ? 'text-marigold' : ''}`}>{t(label)}</NavLink>
                </motion.div>
              ))}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function Footer() {
  const { settings, config } = useApp();
  const t = useT();
  const cols = [
    ['Explore', [['Buy property', '/buy'], ['Rent property', '/rent'], ['Lease land', '/lease-land'], ['Plantation projects', '/plantation'], ['Projects', '/projects'], ['Investment', '/investment']]],
    ['Popular searches', [['Apartments for sale', '/buy?category=Apartment'], ['Villas for sale', '/buy?category=Villa'], ['Plots for sale', '/buy?category=Plot'], ['Houses for rent', '/rent?category=House'], ['Agricultural land for lease', '/lease-land?subType=Agricultural+land'], ['Farm land for sale', '/buy?category=Land']]],
    ['Company', [['About us', '/about'], ['Contact', '/contact'], ['List your property', '/list-your-property'], ['Compare properties', '/compare'], ['Login / Register', '/login'], ['Admin login', '/admin']]],
    ['Legal', [['Privacy policy', '/privacy-policy'], ['Terms and conditions', '/terms'], ['Disclaimer', '/disclaimer'], ['Cookie policy', '/privacy-policy#cookies'], ['Investment risk disclosure', '/disclaimer#risk'], ['Lease terms', '/terms#lease']]],
  ];
  return (
    <footer className="relative overflow-hidden bg-forest-950 pb-28 pt-16 text-white lg:pb-10">
      <div className="grain pointer-events-none absolute inset-0 opacity-60" />
      <div className="wrap relative">
        <div className="grid gap-10 lg:grid-cols-[1.3fr_3fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-white/60">{settings.tagline}</p>
            <ul className="mt-6 space-y-3 text-sm text-white/75">
              <li className="flex gap-3"><Phone size={16} className="mt-0.5 shrink-0 text-marigold" /><a href={`tel:${String(settings.phone).replace(/[^\d+]/g, '')}`} onClick={() => track('call')} className="hover:text-white">{settings.phone}</a></li>
              <li className="flex gap-3"><Mail size={16} className="mt-0.5 shrink-0 text-marigold" /><a href={`mailto:${settings.email}`} className="hover:text-white">{settings.email}</a></li>
              <li className="flex gap-3"><MapPin size={16} className="mt-0.5 shrink-0 text-marigold" /><span>{settings.address}</span></li>
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
            {cols.map(([head, links]) => (
              <div key={head}>
                <h3 className="font-display text-base font-bold text-marigold">{t(head)}</h3>
                <ul className="mt-4 space-y-2.5 text-sm text-white/70">
                  {links.map(([l, to]) => <li key={l}><Link to={to} className="inline-block transition hover:translate-x-1 hover:text-white">{t(l)}</Link></li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
        {config?.cities?.length > 0 && (
          <div className="mt-12 flex flex-wrap gap-2 border-t border-white/10 pt-8 text-sm">
            <span className="mr-2 text-white/50">{t('Real estate in')}</span>
            {config.cities.map((c) => <Link key={c.name} to={`/buy?q=${encodeURIComponent(c.name)}`} className="rounded-full border border-white/15 px-3 py-1 text-white/70 hover:border-marigold hover:text-marigold">{c.name}</Link>)}
          </div>
        )}
        <p className="mt-8 max-w-4xl text-xs leading-relaxed text-white/45">
          {t('Listings are shown on the basis of information supplied by owners and developers. Please verify title, approvals and measurements independently before any transaction.')}{' '}
          {t('Plantation projects are agricultural ventures that carry risk; profit sharing depends on actual revenue and eligible expenses under each signed agreement, and no return is guaranteed.')}
        </p>
        <div className="mt-6 flex flex-col justify-between gap-2 border-t border-white/10 pt-6 text-xs text-white/45 sm:flex-row">
          <span>© {new Date().getFullYear()} {settings.siteName}. {t('All rights reserved.')}</span>
          <span>{t('Sample listings shown for demonstration.')}</span>
        </div>
      </div>
    </footer>
  );
}

function FloatingWhatsApp() {
  const { settings, pageItem } = useApp();
  const t = useT();
  const { pathname } = useLocation();
  const kind = pageItem?.kind || (pathname.startsWith('/plantation') || pathname.startsWith('/investment') ? 'plantation' : pathname.startsWith('/rent') ? 'rent' : pathname.startsWith('/lease') ? 'lease' : 'general');
  if (!hasWhatsApp(settings.whatsapp)) return null;
  return (
    <motion.a href={waLink(settings.whatsapp, kind, pageItem?.item?.title || pageItem?.item?.name)} target="_blank" rel="noopener noreferrer" onClick={() => track('whatsapp', { kind, floating: true })}
      className="group fixed bottom-6 right-6 z-40 hidden items-center lg:flex" aria-label={t('Chat on WhatsApp')} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.2, type: 'spring', stiffness: 200, damping: 14 }}>
      <span className="mr-3 hidden rounded-full bg-white px-4 py-2 text-sm font-semibold text-forest-950 opacity-0 shadow-lift transition group-hover:opacity-100 lg:block">{t('Chat with us')}</span>
      <span className="relative grid h-14 w-14 place-items-center rounded-full bg-[#1FAF53] text-white shadow-lift">
        <span className="absolute inset-0 animate-ring rounded-full bg-[#1FAF53]" />
        <MessageCircle size={26} className="relative" />
      </span>
    </motion.a>
  );
}

// Phone-only bar pinned to the bottom of the screen.
function MobileBar() {
  const { settings, pageItem, openModal } = useApp();
  const t = useT();
  const { pathname } = useLocation();
  const plantation = pathname.startsWith('/plantation') || pathname.startsWith('/investment');
  const kind = pageItem?.kind || (plantation ? 'plantation' : 'general');
  const tel = `tel:${String(settings.phone).replace(/[^\d+]/g, '')}`;
  const call = <a key="c" href={tel} onClick={() => track('call', { bar: true })} className="flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-semibold text-white"><Phone size={19} />{t('Call')}</a>;
  const wa = <a key="w" href={waLink(settings.whatsapp, kind, pageItem?.item?.title || pageItem?.item?.name)} target="_blank" rel="noopener noreferrer" onClick={() => track('whatsapp', { bar: true })} className="flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-semibold text-white"><MessageCircle size={19} />{t('cta.whatsapp')}</a>;
  const enq = <button key="e" onClick={() => openModal({ kind: 'enquiry', type: kind, item: pageItem?.item })} className="m-1.5 flex flex-[1.4] items-center justify-center gap-2 rounded-full bg-marigold text-sm font-bold text-forest-950">{plantation ? <Sprout size={17} /> : <Send size={16} />}{plantation ? t('Invest / Enquire') : t('Enquire')}</button>;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 flex bg-forest-950/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_-10px_rgba(0,0,0,.5)] backdrop-blur lg:hidden">
      {(plantation ? [enq, wa, call] : [call, wa, enq]).filter((x) => x !== wa || hasWhatsApp(settings.whatsapp))}
    </div>
  );
}

function CompareTray() {
  const { compare, clearCompare } = useApp();
  const t = useT();
  const { pathname } = useLocation();
  return (
    <AnimatePresence>
      {compare.length > 0 && pathname !== '/compare' && (
        <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} className="fixed bottom-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full bg-white py-2 pl-5 pr-2 shadow-lift lg:bottom-6">
          <GitCompareArrows size={18} className="text-forest-700" />
          <span className="whitespace-nowrap text-sm font-semibold">{t('{n} selected', { n: compare.length })}</span>
          <button onClick={clearCompare} className="text-sm text-ink/50 hover:text-clay">{t('Clear')}</button>
          <Link to="/compare" className="btn-dark !px-4 !py-2 text-sm">{t('Compare')}</Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function CookieBanner() {
  const { config } = useApp();
  const t = useT();
  const [choice, setChoice] = useState(() => { try { return localStorage.getItem('tv_cookie'); } catch { return 'no'; } });
  useEffect(() => { if (choice === 'yes' && config) loadAnalytics(config.analytics); }, [choice, config]);
  const pick = (c) => { try { localStorage.setItem('tv_cookie', c); } catch { /* ignore */ } setChoice(c); };
  return (
    <AnimatePresence>
      {!choice && (
        <motion.div initial={{ y: 120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 120, opacity: 0 }} transition={{ delay: 1.5, duration: 0.5, ease }} className="fixed inset-x-3 bottom-20 z-[60] mx-auto max-w-xl rounded-3xl bg-white p-5 shadow-lift lg:bottom-6 lg:left-6 lg:right-auto lg:mx-0" role="dialog" aria-label={t('Cookie consent')}>
          <p className="text-sm text-ink/75">{t('We use cookies to remember your saved properties and, with your permission, to measure how the site is used.')} <Link to="/privacy-policy#cookies" className="underline">{t('Cookie policy')}</Link>.</p>
          <div className="mt-4 flex flex-wrap gap-2"><button className="btn-dark !py-2 text-sm" onClick={() => pick('yes')}>{t('Accept all')}</button><button className="btn-line !py-2 text-sm" onClick={() => pick('no')}>{t('Only essential')}</button></div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Toasts() {
  const { toasts } = useApp();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-[90] flex flex-col items-center gap-2 px-4" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div key={t.id} layout initial={{ opacity: 0, y: -16, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className={`rounded-full px-5 py-2.5 text-sm font-semibold shadow-lift ${t.tone === 'warn' ? 'bg-clay text-white' : 'bg-forest-950 text-white'}`}>{t.text}</motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export default function Layout({ children }) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-marigold focus:px-4 focus:py-2 focus:font-semibold">Skip to content</a>
      <Navbar />
      <main id="main">{children}</main>
      <Footer />
      <FloatingWhatsApp />
      <ChatWidget />
      <CompareTray />
      <MobileBar />
      <CookieBanner />
      <Toasts />
    </>
  );
}
export { Toasts };
