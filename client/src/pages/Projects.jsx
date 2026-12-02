import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, Download, MapPin, Send, Sprout } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { inr } from '../lib/util';
import { Breadcrumbs, CallButton, Empty, ease, Loading, MapEmbed, PageHero, Reveal, Tick, useSeo, useHasWhatsApp, WhatsAppButton } from '../components/ui';
import { ProjectCard } from '../components/Cards';
import Gallery from '../components/Gallery';
import { LeadForm } from '../components/LeadForm';
import { Nearby } from './PropertyDetail';
import { useT } from '../i18n';

export function Projects() {
  const t = useT();
  useSeo(t('Real estate projects — residential, villa, plot, commercial and plantation'), t('Explore new residential, villa, plot, commercial, land and plantation projects with pricing, plans and brochures.'));
  const [sp, setSp] = useSearchParams();
  const [data, setData] = useState(null);
  const cat = sp.get('category') || '';
  useEffect(() => { api('/projects').then(setData).catch(() => setData({ items: [], categories: [] })); }, []);
  const list = (data?.items || []).filter((p) => !cat || p.category === cat);
  return (
    <>
      <PageHero title={t('Projects')} text={t('Larger developments — residential towers, villa communities, plotted layouts, commercial buildings, farm estates and plantations.')} image="/img/p37.webp" crumbs={[{ name: t('nav.projects') }]} />
      <section className="wrap py-12 sm:py-16">
        <div className="no-scrollbar -mx-4 mb-10 flex gap-2 overflow-x-auto px-4" role="tablist" aria-label={t('Project category')}>
          {['', ...(data?.categories || [])].map((c) => (
            <button key={c} role="tab" aria-selected={cat === c} onClick={() => setSp(c ? { category: c } : {}, { replace: true, preventScrollReset: true })} className={`relative shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${cat === c ? 'text-white' : 'bg-white text-ink/70 hover:text-ink'}`}>
              {cat === c && <motion.span layoutId="proj-pill" className="absolute inset-0 rounded-full bg-forest-900" />}<span className="relative">{c ? t(c) : t('All projects')}</span>
            </button>
          ))}
        </div>
        {!data ? <Loading /> : list.length === 0 ? <Empty title={t('No projects in this category yet')} text={t('Check another category, or ask us what is coming up.')} /> : <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{list.map((p, i) => <ProjectCard key={p.id} p={p} index={i} />)}</div>}
      </section>
    </>
  );
}

export function ProjectDetail() {
  const t = useT();
  const hasWa = useHasWhatsApp();
  const { slug } = useParams();
  const { openModal, setPageItem } = useApp();
  const [p, setP] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { setP(null); api(`/projects/${slug}`).then((d) => setP(d.item)).catch((e) => setErr(e.message)); }, [slug]);
  const isPl = p?.category === 'Plantation Projects';
  useEffect(() => { if (p) setPageItem({ item: p, kind: isPl ? 'plantation' : 'project' }); return () => setPageItem(null); }, [p]); // eslint-disable-line
  useSeo(p ? `${p.name} — ${p.areaName}, ${p.city}` : '', p?.overview);
  if (err) return <div className="wrap pb-24 pt-36"><Empty title={t('Project not found')} text={err} action={<Link to="/projects" className="btn-dark">{t('All projects')}</Link>} /></div>;
  if (!p) return <Loading />;
  const H = ({ children }) => <h2 className="text-2xl font-bold text-forest-950 sm:text-3xl">{children}</h2>;

  return (
    <>
      <div className="bg-forest-950 pb-40 pt-28 text-white sm:pt-32">
        <div className="wrap">
          <Breadcrumbs light items={[{ name: t('nav.projects'), to: '/projects' }, { name: t(p.category), to: `/projects?category=${encodeURIComponent(p.category)}` }, { name: p.name }]} />
          <div className="mt-6 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <div className="flex flex-wrap gap-2"><span className="chip bg-marigold text-forest-950">{t(p.category)}</span><span className="chip bg-white/15">{t(p.status)}</span><span className="chip bg-white/15">ID {p.id}</span></div>
              <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease }} className="mt-4 max-w-3xl text-3xl font-extrabold leading-tight sm:text-6xl">{p.name}</motion.h1>
              <p className="mt-3 flex items-center gap-2 text-white/70"><MapPin size={17} className="text-marigold" />{p.address}</p>
            </div>
            <div className="shrink-0 lg:text-right"><div className="text-white/60">{t('Price range')}</div><div className="font-display text-3xl font-extrabold text-marigold sm:text-4xl">{inr(p.priceFrom)} – {inr(p.priceTo)}</div></div>
          </div>
        </div>
      </div>
      <div className="wrap -mt-32 pb-20">
        <Gallery images={p.gallery} title={p.name} />
        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_24rem]">
          <div className="min-w-0 space-y-14">
            <section><H>{t('Project overview')}</H><p className="mt-4 max-w-3xl text-lg leading-relaxed text-ink/75">{p.overview}</p>
              <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">{[['Status', t(p.status)], ['Possession', p.possession], ['Approvals', p.rera], ['Developer', p.developer]].map(([k, v]) => <div key={k} className="rounded-2xl bg-white p-4 shadow-soft"><dt className="text-xs text-ink/50">{t(k)}</dt><dd className="mt-1 font-semibold leading-snug">{v}</dd></div>)}</dl>
              {isPl && p.plantationSlug && <Link to={`/plantation/${p.plantationSlug}`} className="btn-dark mt-6"><Sprout size={16} />{t('See profit-sharing terms and risks')}</Link>}
            </section>

            <Reveal as="section"><H>{t('Configurations and pricing')}</H>
              <div className="mt-5 overflow-hidden rounded-3xl bg-white shadow-soft">
                <table className="w-full text-left"><thead><tr className="bg-forest-900 text-sm text-white"><th className="px-5 py-3.5 font-semibold">{t('Configuration')}</th><th className="px-5 py-3.5 font-semibold">{t('Size')}</th><th className="px-5 py-3.5 text-right font-semibold">{t('Starting price')}</th></tr></thead>
                  <tbody>{p.configurations.map((c) => <tr key={c.name} className="border-t border-forest-900/10 transition hover:bg-paper"><td className="px-5 py-4 font-display font-bold">{c.name}</td><td className="px-5 py-4 text-ink/70">{c.size}</td><td className="px-5 py-4 text-right font-display text-lg font-bold text-forest-700">{inr(c.price)}</td></tr>)}</tbody></table>
              </div>
              <p className="mt-3 text-sm text-ink/50">{t('Prices are indicative and exclude registration, taxes and other statutory charges.')}</p>
            </Reveal>

            {p.amenities?.length > 0 && <Reveal as="section"><H>{t('Amenities')}</H><ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">{p.amenities.map((a) => <li key={a} className="flex items-center gap-2.5 rounded-2xl bg-white px-4 py-3 font-medium shadow-soft"><CheckCircle2 size={18} className="shrink-0 text-forest-600" />{t(a)}</li>)}</ul></Reveal>}

            {p.floorPlans?.length > 0 && <Reveal as="section"><H>{t('Floor plans')}</H><div className="mt-5 grid gap-4 sm:grid-cols-2">{p.floorPlans.map((f) => <div key={f} className="overflow-hidden rounded-3xl bg-white p-3 shadow-soft"><img src={f} alt={t('Floor plan of {title}', { title: p.name })} loading="lazy" /></div>)}</div><button className="btn-line mt-4 !py-2.5 text-sm" onClick={() => openModal({ kind: 'floorplan', item: p })}><Download size={16} />{t('Get all floor plans')}</button></Reveal>}

            {p.advantages?.length > 0 && <Reveal as="section"><H>{t('Location advantages')}</H><ul className="mt-5 grid gap-3 text-lg sm:grid-cols-2">{p.advantages.map((a) => <Tick key={a}>{a}</Tick>)}</ul></Reveal>}

            <Reveal as="section"><H>{t('Location')}</H><div className="mt-5"><MapEmbed lat={p.lat} lng={p.lng} title={p.name} address={p.address} /></div><Nearby items={p.nearby} /></Reveal>

            <Reveal as="section" className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-3xl bg-white p-6 shadow-soft"><h3 className="font-display text-xl font-bold">{t('Developer')}</h3><p className="mt-2 text-ink/70">{p.developer}</p></div>
              <div className="rounded-3xl bg-white p-6 shadow-soft"><h3 className="font-display text-xl font-bold">{t('Investment information')}</h3><p className="mt-2 text-ink/70">{p.investmentInfo}</p></div>
            </Reveal>
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="card overflow-hidden">
              <div className="bg-forest-900 px-6 py-5 text-white"><div className="text-sm text-white/60">{t('From')} {inr(p.priceFrom)}</div><div className="font-display text-2xl font-bold">{t('Enquire about this project')}</div></div>
              <div className="p-6"><LeadForm key={p.id} kind={isPl ? 'plantation' : 'project'} item={p} /></div>
              <div className="grid grid-cols-2 gap-2 border-t border-forest-900/10 p-4">
                <button className="btn-gold col-span-2" onClick={() => openModal({ kind: 'brochure', item: p })}><Download size={16} />{t('Download brochure')}</button>
                <CallButton item={p} className={`btn-line !px-3 ${hasWa ? '' : 'col-span-2'}`} /><WhatsAppButton kind={isPl ? 'plantation' : 'buy'} item={p} className="btn-wa !px-3" />
                <button className="btn-dark col-span-2" onClick={() => openModal({ kind: 'visit', item: p })}><Send size={16} />{t('Schedule site visit')}</button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
