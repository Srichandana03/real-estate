import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion';
import { ArrowUpRight, BadgeCheck, CalendarCheck, FileCheck2, Handshake, MapPin, Scale, Send, ShieldAlert } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { srcSet } from '../lib/util';
import { CallButton, Counter, ease, Reveal, SectionHead, useSeo, useHasWhatsApp, WhatsAppButton } from '../components/ui';
import { CardSkeleton, PlantationCard, ProjectCard, PropertyCard } from '../components/Cards';
import Recommendations from '../components/Recommendations';
import SearchPanel from '../components/SearchPanel';
import HowItWorks from '../components/HowItWorks';
import { ProfitFlow } from '../components/ProfitShare';
import { LeadForm } from '../components/LeadForm';
import { useI18n, useT } from '../i18n';

const HERO = {
  buy: { img: '/img/p02.webp', line: ['Homes, plots and land', 'you can own outright.'], sub: 'Apartments, villas, independent houses, plots, commercial space and farm land — each with its documents checked before it is listed.' },
  rent: { img: '/img/p09.webp', line: ['A place to live,', 'ready when you are.'], sub: 'Houses, flats, villas, shops and offices with rent, deposit and maintenance stated upfront.' },
  lease: { img: '/img/p47.webp', line: ['Farmland and sites', 'on long lease.'], sub: 'Agricultural, plantation, commercial and industrial land with water, power, road and soil details on every listing.' },
  plantation: { img: '/img/p41.webp', line: ['Plantations run', 'on shared profit.'], sub: 'Managed farm projects where revenue, eligible expenses and each party’s share are written down before you commit.' },
};

function Hero() {
  const { t, lang } = useI18n();
  // Devanagari and Telugu vowel signs sit above and below the letters: give each clipped line room
  const indic = lang === 'hi' || lang === 'te';
  const { openModal } = useApp();
  const [mode, setMode] = useState('buy');
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['0%', '22%']);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const h = HERO[mode];
  // warm the other hero photos so switching tabs is instant
  useEffect(() => { const t = setTimeout(() => Object.values(HERO).forEach((x) => { const i = new Image(); i.sizes = '100vw'; i.srcset = srcSet(x.img); i.src = x.img; }), 4000); return () => clearTimeout(t); }, []);

  return (
    <section ref={ref} className="relative flex min-h-[100svh] flex-col justify-end overflow-hidden bg-forest-950 pb-10 pt-28 text-white sm:pb-16">
      <motion.div className="absolute inset-0" style={{ y }}>
        <AnimatePresence initial={false}>
          <motion.img key={mode} src={h.img} srcSet={srcSet(h.img)} sizes="100vw" alt="" fetchpriority="high" className="absolute inset-0 h-full w-full object-cover" initial={{ opacity: 0, scale: 1.12 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ opacity: { duration: 0.9 }, scale: { duration: 6, ease: 'easeOut' } }} />
        </AnimatePresence>
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-t from-forest-950 via-forest-950/55 to-forest-950/40" />
      <div className="absolute inset-0 bg-gradient-to-r from-forest-950/70 to-transparent" />

      <motion.div className="wrap relative" style={{ opacity: fade }}>
        <h1 className={`max-w-5xl text-[2.6rem] font-extrabold sm:text-7xl lg:text-[5.5rem] ${indic ? 'leading-[1.25]' : 'leading-[0.98]'}`} aria-live="polite">
          <AnimatePresence mode="wait">
            <motion.span key={mode} className="block" initial="hide" animate="show" exit="exit" variants={{ show: { transition: { staggerChildren: 0.1 } } }}>
              {h.line.map((l, i) => (
                <span key={l} className={`block overflow-hidden ${indic ? 'pb-2 pt-3' : 'pb-1'}`}>
                  <motion.span className={`block ${i === 1 ? 'text-marigold' : ''}`} variants={{ hide: { y: '105%' }, show: { y: 0, transition: { duration: 0.8, ease } }, exit: { y: '-105%', transition: { duration: 0.35, ease: 'easeIn' } } }}>{t(l)}</motion.span>
                </span>
              ))}
            </motion.span>
          </AnimatePresence>
        </h1>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p key={mode} className="mt-5 max-w-xl text-lg text-white/80" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.35, duration: 0.6 } }} exit={{ opacity: 0 }}>{t(h.sub)}</motion.p>
        </AnimatePresence>

        <motion.div className="mt-8" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.5, ease }}>
          <SearchPanel mode={mode} onMode={setMode} />
        </motion.div>
        <motion.div className="mt-5 flex flex-wrap gap-2.5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}>
          <button className="btn-gold" onClick={() => openModal({ kind: 'enquiry', type: mode === 'plantation' ? 'plantation' : 'general' })}><Send size={16} />{t('Enquire now')}</button>
          <WhatsAppButton kind={mode} />
          <CallButton className="btn-ghost" />
        </motion.div>
      </motion.div>
    </section>
  );
}

const CATS = [
  { k: 'buy', to: '/buy', title: 'Buy property', text: 'Apartments, villas, houses, plots, commercial and farm land', img: '/img/p25.webp', span: 'lg:col-span-7' },
  { k: 'rent', to: '/rent', title: 'Rent property', text: 'Houses, flats, villas, shops and offices', img: '/img/p56.webp', span: 'lg:col-span-5' },
  { k: 'lease', to: '/lease-land', title: 'Lease land', text: 'Agricultural, plantation, commercial and industrial land', img: '/img/p48.webp', span: 'lg:col-span-5' },
  { k: 'plantation', to: '/plantation', title: 'Plantation investment', text: 'Land, plantation management, investment and profit sharing', img: '/img/p51.webp', span: 'lg:col-span-7' },
];

function Categories() {
  const t = useT();
  const { config } = useApp();
  return (
    <section className="wrap py-20 sm:py-28">
      <SectionHead title={t('Four ways to use this marketplace')} text={t('Whether you want to own, live in, farm on or invest alongside — start from the door that fits.')} />
      <div className="grid gap-4 lg:grid-cols-12">
        {CATS.map((c, i) => (
          <Reveal key={c.k} delay={i * 0.08} className={c.span}>
            <Link to={c.to} className="group relative flex h-72 items-end overflow-hidden rounded-[2rem] p-7 text-white sm:h-80">
              <img src={c.img} srcSet={srcSet(c.img)} sizes="(min-width: 1024px) 55vw, 95vw" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1500ms] ease-out group-hover:scale-110" />
              <span className="absolute inset-0 bg-gradient-to-t from-forest-950/90 via-forest-950/30 to-transparent transition-opacity duration-500 group-hover:opacity-80" />
              <span className="absolute right-5 top-5 grid h-12 w-12 place-items-center rounded-full bg-white text-forest-950 transition duration-500 group-hover:rotate-45 group-hover:bg-marigold"><ArrowUpRight /></span>
              <span className="relative">
                <span className="chip mb-3 bg-white/15 backdrop-blur">{config?.counts?.[c.k] ?? '—'} listed</span>
                <span className="block font-display text-3xl font-extrabold sm:text-4xl">{t(c.title)}</span>
                <span className="mt-1 block max-w-sm text-white/75">{t(c.text)}</span>
              </span>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function useList(path) {
  const [items, setItems] = useState(null);
  useEffect(() => { let on = true; api(path).then((d) => on && setItems(d.items)).catch(() => on && setItems([])); return () => { on = false; }; }, [path]);
  return items;
}
const ViewAll = ({ to, children }) => <Link to={to} className="btn-line shrink-0 self-start sm:self-auto">{children}<ArrowUpRight size={16} /></Link>;
const Grid = ({ items, render, n = 3 }) => (
  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{items ? items.map(render) : Array.from({ length: n }).map((_, i) => <CardSkeleton key={i} />)}</div>
);

const WHY = [
  [FileCheck2, 'Documents checked first', 'Title, approvals and ownership papers are reviewed before a listing goes live, and the status is shown on the page.'],
  [Scale, 'Terms in plain sight', 'Rent, deposit, lease period, expenses and profit-sharing ratios are written out — not hidden behind a call.'],
  [CalendarCheck, 'Site visits arranged', 'Pick a date and time. A team member confirms and meets you at the property, land or farm.'],
  [Handshake, 'One team, four needs', 'Sale, rental, land lease and plantation projects are handled by the same desk, so nothing is lost between departments.'],
  [ShieldAlert, 'No guaranteed-return claims', 'Farm income depends on weather and markets. Every plantation page lists its risks next to its terms.'],
  [BadgeCheck, 'Owners list directly', 'Property and land owners can submit a listing; it is published only after an administrator approves it.'],
];

export default function Home() {
  const t = useT();
  const hasWa = useHasWhatsApp();
  const { config, settings, openModal } = useApp();
  useSeo(t('Properties for sale, houses for rent, land for lease and plantation projects'), t('Buy apartments, villas and plots, rent houses, lease agricultural land and explore profit-sharing plantation projects on one verified marketplace.'));
  const featured = useList('/properties?featured=1&limit=6&sort=latest');
  const projects = useList('/projects');
  const rentals = useList('/properties?type=rent&limit=6');
  const lease = useList('/properties?type=lease&limit=3');
  const plantations = useList('/plantations');
  const counts = config?.counts || {};

  return (
    <>
      <Hero />
      <Categories />

      <section className="wrap pb-20 sm:pb-28">
        <SectionHead title={t('Featured properties')} text={t('Hand-picked listings across sale, rent and lease.')} action={<ViewAll to="/buy">{t('All properties')}</ViewAll>} />
        <Grid items={featured} n={6} render={(p, i) => <PropertyCard key={p.id} p={p} index={i} />} />
        <Recommendations onlyWithHistory limit={3} />
      </section>

      <section className="bg-paper-dark py-20 sm:py-28">
        <div className="wrap">
          <SectionHead title={t('New projects')} text={t('Larger residential, villa, plot, commercial and land developments.')} action={<ViewAll to="/projects">{t('All projects')}</ViewAll>} />
          <Grid items={projects?.slice(0, 3)} render={(p, i) => <ProjectCard key={p.id} p={p} index={i} />} />
        </div>
      </section>

      <section className="py-20 sm:py-28">
        <div className="wrap"><SectionHead title={t('Rental properties')} text={t('Monthly rent, deposit and maintenance are on every card’s page.')} action={<ViewAll to="/rent">{t('All rentals')}</ViewAll>} /></div>
        {/* a sideways rail: drag or swipe */}
        <div className="no-scrollbar flex snap-x gap-6 overflow-x-auto px-4 pb-6 sm:px-6 lg:px-[max(2rem,calc((100vw-80rem)/2+2rem))]">
          {(rentals || Array.from({ length: 4 })).map((p, i) => <div key={p?.id || i} className="w-[20rem] shrink-0 snap-start sm:w-[23rem]">{p ? <PropertyCard p={p} index={0} /> : <CardSkeleton />}</div>)}
        </div>
      </section>

      <section className="wrap pb-20 sm:pb-28">
        <SectionHead title={t('Land for lease')} text={t('Lease period, advance, intended use, water, power and road access — all stated.')} action={<ViewAll to="/lease-land">{t('All lease land')}</ViewAll>} />
        <Grid items={lease} render={(p, i) => <PropertyCard key={p.id} p={p} index={i} />} />
      </section>

      <section className="relative overflow-hidden bg-forest-900 py-20 text-white sm:py-28">
        <div className="grain pointer-events-none absolute inset-0" />
        <div className="wrap relative">
          <div className="grid items-center gap-14 lg:grid-cols-2">
            <div>
              <Reveal><h2 className="h-sec !text-white">{t('Plantation opportunities, with the sharing formula on the table')}</h2></Reveal>
              <Reveal delay={0.1}><p className="lead mt-4 !text-white/70">{t('Land, plantation management and investment come together in one project. After the harvest is sold and eligible expenses are deducted, the net profit is shared in the ratio written in that project’s agreement — often 50:50.')}</p></Reveal>
              <Reveal delay={0.2}><p className="mt-4 max-w-xl rounded-2xl border border-marigold/40 bg-marigold/10 px-5 py-4 text-sm text-white/85">{t('Profit sharing is not a fixed or guaranteed return. Farm revenue changes with weather, yield and market prices. Read each project’s terms and risk factors.')}</p></Reveal>
              <Reveal delay={0.3} className="mt-7 flex flex-wrap gap-3">
                <Link to="/plantation" className="btn-gold">{t('See plantation projects')}</Link>
                <Link to="/investment" className="btn-ghost">{t('How sharing is calculated')}</Link>
              </Reveal>
            </div>
            <ProfitFlow />
          </div>
          <div className="mt-16 grid gap-6 lg:grid-cols-2">
            {(plantations || []).slice(0, 2).map((p, i) => <PlantationCard key={p.id} p={p} index={i} />)}
          </div>
        </div>
      </section>

      <section className="wrap py-20 sm:py-28">
        <SectionHead title={t('Why people list and look here')} />
        <div className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {WHY.map(([Icon, head, d], i) => (
            <Reveal key={head} delay={(i % 3) * 0.08} className="group">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-forest-900 text-marigold transition duration-500 group-hover:-translate-y-1 group-hover:rotate-[-6deg] group-hover:bg-marigold group-hover:text-forest-950"><Icon size={26} /></span>
              <h3 className="mt-5 text-xl font-bold text-forest-950">{t(head)}</h3>
              <p className="mt-2 leading-relaxed text-ink/65">{t(d)}</p>
            </Reveal>
          ))}
        </div>
        <Reveal className="mt-16 grid grid-cols-2 gap-y-8 rounded-[2rem] bg-white p-8 shadow-soft sm:grid-cols-5 sm:p-10">
          {[['For sale', counts.buy], ['For rent', counts.rent], ['Land on lease', counts.lease], ['Plantation projects', counts.plantation], ['Projects', counts.projects]].map(([l, n]) => (
            <div key={l}><div className="font-display text-5xl font-extrabold text-forest-900"><Counter to={n || 0} /></div><div className="mt-1 text-sm text-ink/60">{t('{label} right now', { label: t(l) })}</div></div>
          ))}
        </Reveal>
      </section>

      <section className="overflow-hidden bg-paper-dark py-20 sm:py-24">
        <div className="wrap"><SectionHead title={t('Where the listings are')} text={t('Pick a city to see what is available there.')} /></div>
        <div className="relative flex overflow-hidden" aria-hidden>
          <div className="flex shrink-0 animate-marquee items-center gap-10 pr-10 hover:[animation-play-state:paused]">
            {[...(config?.areas || []), ...(config?.areas || [])].map((a, i) => <span key={i} className="flex shrink-0 items-center gap-3 font-display text-4xl font-extrabold text-forest-900/25 sm:text-6xl"><MapPin className="text-marigold" size={28} />{a}</span>)}
          </div>
        </div>
        <div className="wrap mt-10 flex flex-wrap gap-3">
          {(config?.cities || []).map((c, i) => (
            <Reveal key={c.name} delay={i * 0.04}><Link to={`/buy?q=${encodeURIComponent(c.name)}`} className="group flex items-center gap-3 rounded-full bg-white py-2 pl-5 pr-2 font-semibold shadow-soft transition hover:bg-forest-900 hover:text-white">{c.name}<span className="grid h-8 min-w-8 place-items-center rounded-full bg-paper px-2 text-sm text-forest-900 transition group-hover:bg-marigold">{c.count}</span></Link></Reveal>
          ))}
        </div>
      </section>

      <section className="relative overflow-hidden bg-forest-950 py-20 sm:py-28">
        <div className="wrap">
          <SectionHead light title={t('How it works')} text={t('Choose who you are to see the steps from first search to signed agreement.')} />
          <HowItWorks />
        </div>
      </section>

      <section className="wrap py-20 sm:py-28" id="enquire">
        <div className="grid gap-10 overflow-hidden rounded-[2.5rem] bg-white shadow-soft lg:grid-cols-2">
          <div className="relative min-h-72">
            <img src="/img/p22.webp" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-forest-950/85 to-forest-950/10" />
            <div className="absolute inset-x-0 bottom-0 p-8 text-white">
              <h2 className="text-3xl font-extrabold sm:text-4xl">{t('Tell us what you are looking for')}</h2>
              <p className="mt-2 max-w-md text-white/75">{t('Leave your number and a line about your requirement. A person from our team calls back during working hours: {hours}.', { hours: settings.hours })}</p>
            </div>
          </div>
          <div className="p-6 sm:p-10"><LeadForm kind="general" submitLabel="Request a call back" /></div>
        </div>
      </section>

      <section className="wrap pb-20 sm:pb-28">
        <Reveal className="relative overflow-hidden rounded-[2.5rem] bg-marigold px-6 py-14 text-center text-forest-950 sm:px-12 sm:py-20">
          <motion.div aria-hidden className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/25" animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 8, repeat: Infinity }} />
          <motion.div aria-hidden className="absolute -bottom-24 -left-10 h-72 w-72 rounded-full bg-forest-900/10" animate={{ scale: [1.1, 1, 1.1] }} transition={{ duration: 9, repeat: Infinity }} />
          <h2 className="relative mx-auto max-w-3xl text-4xl font-extrabold leading-[1.02] sm:text-6xl">{t('Prefer to talk it through?')}</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-lg text-forest-950/75">{hasWa ? t('Message us on WhatsApp or call {phone}. No forms needed.', { phone: settings.phone }) : t('Call us on {phone}. No forms needed.', { phone: settings.phone })}</p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <WhatsAppButton label={t('Chat on WhatsApp')} />
            <CallButton className="btn-dark" />
            <button className="btn-line !border-forest-950/40" onClick={() => openModal({ kind: 'visit' })}>{t('Schedule a site visit')}</button>
          </div>
        </Reveal>
      </section>
    </>
  );
}
