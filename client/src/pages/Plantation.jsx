import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertTriangle, Download, MapPin, Send, Sprout, Tractor, UserRound, Wallet } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { inr } from '../lib/util';
import { Breadcrumbs, CallButton, Empty, ease, Loading, MapEmbed, PageHero, Reveal, SectionHead, useSeo, useHasWhatsApp, WhatsAppButton } from '../components/ui';
import { PlantationCard } from '../components/Cards';
import { ProfitFlow, ShareCalculator } from '../components/ProfitShare';
import { LeadForm } from '../components/LeadForm';
import Gallery from '../components/Gallery';
import { Nearby } from './PropertyDetail';
import { useT } from '../i18n';

export function Plantations() {
  const t = useT();
  useSeo(t('Plantation investment opportunities with profit sharing'), t('Managed plantation projects with transparent profit-sharing terms, expenses and risk disclosures. Returns are not guaranteed.'));
  const [sp] = useSearchParams();
  const [items, setItems] = useState(null);
  useEffect(() => { api('/plantations').then((d) => setItems(d.items)).catch(() => setItems([])); }, []);
  const q = (sp.get('q') || '').toLowerCase();
  const max = Number(sp.get('maxPrice')) || Infinity;
  const list = (items || []).filter((p) => (!q || `${p.name} ${p.city} ${p.areaName} ${p.district} ${p.state} ${p.plantationType}`.toLowerCase().includes(q)) && p.minInvestment <= max);

  return (
    <>
      <PageHero title={t('Plantation opportunities')} text={t('Agricultural projects that combine land, plantation management and investment, with net profit shared as each project’s agreement sets out.')} image="/img/p41.webp" crumbs={[{ name: t('nav.plantation') }]}>
        <div className="mt-7 flex flex-wrap gap-3"><Link to="/investment" className="btn-gold">{t('How profit sharing works')}</Link><WhatsAppButton kind="plantation" /></div>
      </PageHero>
      <section className="wrap py-14 sm:py-20">
        <Reveal className="mb-10 flex gap-4 rounded-3xl border border-clay/25 bg-clay/[.06] p-5 sm:p-6">
          <AlertTriangle className="mt-0.5 shrink-0 text-clay" />
          <p className="text-ink/80"><b>{t('Please read before you enquire.')}</b> {t('These are farming ventures, not deposits. Income depends on weather, yield and market prices, and can be nil in some years. Profit sharing applies to net profit after eligible expenses and is not a guaranteed return.')}</p>
        </Reveal>
        {!items ? <Loading /> : list.length === 0 ? <Empty title={t('No projects match your search')} text={t('Try a different location or a higher budget.')} action={<Link to="/plantation" className="btn-dark">{t('Show all projects')}</Link>} />
          : <div className="grid gap-6 lg:grid-cols-2">{list.map((p, i) => <PlantationCard key={p.id} p={p} index={i} />)}</div>}
      </section>
      <section className="bg-forest-900 py-20 text-white">
        <div className="wrap grid items-center gap-12 lg:grid-cols-2">
          <div><h2 className="h-sec !text-white">{t('From harvest to each party’s share')}</h2><p className="lead mt-4 !text-white/70">{t('Every project follows the same order of calculation. Only the percentages and the list of eligible expenses change, and both are written into the agreement.')}</p><Link to="/investment" className="btn-gold mt-7">{t('Read the full explanation')}</Link></div>
          <ProfitFlow />
        </div>
      </section>
    </>
  );
}

function Stat({ k, v }) { const t = useT(); return <div className="rounded-2xl bg-white p-5 shadow-soft"><div className="text-xs text-ink/50">{t(k)}</div><div className="mt-1 font-display text-lg font-bold leading-snug text-forest-950">{v}</div></div> }
function Term({ k, v }) { const t = useT(); return v ? <div className="border-b border-forest-900/10 py-5 last:border-0 sm:grid sm:grid-cols-[14rem_1fr] sm:gap-6"><dt className="font-display font-bold text-forest-950">{t(k)}</dt><dd className="mt-1 leading-relaxed text-ink/75 sm:mt-0">{v}</dd></div> : null }

export function PlantationDetail() {
  const t = useT();
  const hasWa = useHasWhatsApp();
  const { slug } = useParams();
  const { openModal, setPageItem } = useApp();
  const [p, setP] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { setP(null); api(`/plantations/${slug}`).then((d) => setP(d.item)).catch((e) => setErr(e.message)); }, [slug]);
  useEffect(() => { if (p) setPageItem({ item: p, kind: 'plantation' }); return () => setPageItem(null); }, [p]); // eslint-disable-line
  useSeo(p ? `${p.name} — ${t('plantation project in {city}', { city: p.city })}` : '', p?.description);
  if (err) return <div className="wrap pb-24 pt-36"><Empty title={t('Project not found')} text={err} action={<Link to="/plantation" className="btn-dark">{t('All plantation projects')}</Link>} /></div>;
  if (!p) return <Loading />;
  const f = p.financials || {};
  const net = (f.revenue || 0) - (f.expenses || 0);
  const s = p.share;

  return (
    <>
      <div className="bg-forest-950 pb-40 pt-28 text-white sm:pt-32">
        <div className="wrap">
          <Breadcrumbs light items={[{ name: t('nav.plantation'), to: '/plantation' }, { name: p.name }]} />
          <div className="mt-6 flex flex-wrap gap-2"><span className="chip bg-marigold text-forest-950"><Sprout size={13} />{t('Plantation project')}</span><span className="chip bg-white/15">ID {p.id}</span><span className="chip bg-white/15">{s.investorPct}:{s.operatorPct} {t('profit share')}</span></div>
          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease }} className="mt-4 max-w-4xl text-3xl font-extrabold leading-tight sm:text-6xl">{p.name}</motion.h1>
          <p className="mt-3 flex items-center gap-2 text-white/70"><MapPin size={17} className="text-marigold" />{p.areaName}, {p.city}, {t('{name} district', { name: p.district })}, {p.state}</p>
        </div>
      </div>
      <div className="wrap -mt-32 pb-20">
        <Gallery images={p.images} title={p.name} />
        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_24rem]">
          <div className="min-w-0 space-y-14">
            <section>
              <p className="max-w-3xl text-lg leading-relaxed text-ink/75">{p.description}</p>
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Stat k="Plantation type" v={p.plantationType} /><Stat k="Total land area" v={`${p.totalArea} ${t('acres')}`} /><Stat k="Available area" v={`${p.availableArea} ${t('acres')}`} />
                <Stat k="Plants / trees" v={Number(p.plantCount).toLocaleString('en-IN')} /><Stat k="Project duration" v={p.duration} /><Stat k="Expected harvest period" v={p.harvestPeriod} />
                <Stat k="Development stage" v={p.stage} /><Stat k="Investment requirement" v={`${inr(p.minInvestment)} ${p.investmentUnit || ''}`} /><Stat k="Project expenses" v={p.expensesNote} />
              </div>
            </section>

            <Reveal as="section">
              <h2 className="text-2xl font-bold text-forest-950 sm:text-3xl">{t('Who does what')}</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                {[[UserRound, 'Owns the land', p.parties?.landOwner], [Wallet, 'Funds the project', p.parties?.funder], [Tractor, 'Manages the plantation', p.parties?.manager]].map(([I, k, v], i) => (
                  <motion.div key={k} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1, ease }} className="rounded-3xl bg-forest-900 p-6 text-white"><I className="text-marigold" /><div className="mt-4 text-sm text-white/55">{t(k)}</div><div className="mt-1 font-semibold leading-snug">{v}</div></motion.div>
                ))}
              </div>
              <dl className="mt-6 rounded-3xl bg-white px-6 shadow-soft"><Term k="Operating model" v={p.operatingModel} /><Term k="Revenue model" v={p.revenueModel} /></dl>
            </Reveal>

            <section className="rounded-[2rem] bg-forest-900 p-6 text-white sm:p-10">
              <h2 className="text-2xl font-bold sm:text-3xl">{t('How profit is shared in this project')}</h2>
              <p className="mt-2 max-w-2xl text-white/65">{t('The ratio below is set for this project in its agreement. Other projects may use a different ratio.')}</p>
              <div className="mt-8"><ProfitFlow share={s} /></div>
            </section>

            <ShareCalculator share={s} />

            <Reveal as="section">
              <h2 className="text-2xl font-bold text-forest-950 sm:text-3xl">{t('Project financial dashboard')}</h2>
              <p className="mt-2 text-ink/60">{t('Figures to date from project records. They describe what has happened so far, not what will happen.')}</p>
              <div className="mt-5 overflow-hidden rounded-3xl bg-white shadow-soft">
                <table className="w-full text-left">
                  <thead><tr className="bg-forest-900 text-sm text-white"><th className="px-6 py-3.5 font-semibold">{t('Particular')}</th><th className="px-6 py-3.5 text-right font-semibold">{t('Amount')}</th></tr></thead>
                  <tbody className="tabular-nums">
                    {[[t('Total project investment'), f.totalInvestment], [t('Total revenue'), f.revenue], [t('Eligible expenses'), f.expenses], [t('Net profit'), net, true], [t('{who} share — {n}%', { who: t(s.investorLabel), n: s.investorPct }), Math.max(net, 0) * s.investorPct / 100], [t('{who} share — {n}%', { who: t(s.operatorLabel), n: s.operatorPct }), Math.max(net, 0) * s.operatorPct / 100]].map(([k, v, bold]) => (
                      <tr key={k} className={`border-t border-forest-900/10 ${bold ? 'bg-marigold/15 font-bold' : ''}`}><td className="px-6 py-3.5">{k}</td><td className={`px-6 py-3.5 text-right font-semibold ${v < 0 ? 'text-clay' : ''}`}>{v < 0 ? '−' : ''}{inr(Math.abs(v || 0), { short: false })}</td></tr>
                    ))}
                  </tbody>
                </table>
                <div className="border-t border-forest-900/10 px-6 py-5">
                  <div className="flex justify-between text-sm"><span className="font-semibold">{t('Project progress')}</span><span className="tabular-nums">{t('{n}% of project duration', { n: f.progress || 0 })}</span></div>
                  <div className="mt-2 h-3 overflow-hidden rounded-full bg-forest-900/10"><motion.div className="h-full rounded-full bg-forest-700" initial={{ width: 0 }} whileInView={{ width: `${f.progress || 0}%` }} viewport={{ once: true }} transition={{ duration: 1.2, ease }} /></div>
                </div>
              </div>
              {net <= 0 && <p className="mt-3 text-sm text-ink/60">{t('No net profit has been recorded yet, so nothing has been shared so far.')}</p>}
            </Reveal>

            <Reveal as="section">
              <h2 className="text-2xl font-bold text-forest-950 sm:text-3xl">{t('Terms you should read')}</h2>
              <dl className="mt-4 rounded-3xl bg-white px-6 shadow-soft">
                <Term k="Investment amount" v={`${inr(p.minInvestment, { short: false })} ${p.investmentUnit || ''}`} />
                <Term k="Eligible expenses" v={p.terms?.eligibleExpenses} /><Term k="Revenue calculation" v={p.terms?.revenueCalc} /><Term k="Definition of net profit" v={p.terms?.netProfitDef} />
                <Term k="Profit-sharing ratio" v={t('{a}% to {x}; {b}% to {y}', { a: s.investorPct, x: t(s.investorLabel), b: s.operatorPct, y: t(s.operatorLabel) })} />
                <Term k="Loss-sharing mechanism" v={p.terms?.lossSharing} /><Term k="Payment frequency" v={p.terms?.paymentFrequency} /><Term k="Project duration" v={p.duration} /><Term k="Exit conditions" v={p.terms?.exit} /><Term k="Agreement terms" v={p.terms?.agreement} />
              </dl>
            </Reveal>

            <Reveal as="section" className="rounded-[2rem] border-2 border-clay/30 bg-clay/[.05] p-6 sm:p-8">
              <h2 className="flex items-center gap-3 text-2xl font-bold text-clay sm:text-3xl"><AlertTriangle />{t('Risk factors')}</h2>
              <ul className="mt-5 space-y-3">{(p.risks || []).map((r) => <li key={r} className="flex gap-3 leading-relaxed text-ink/80"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-clay" />{r}</li>)}</ul>
              <p className="mt-5 text-sm text-ink/60">{t('This page is information, not an offer or advice. Take independent legal and financial advice before signing. See the full')} <Link to="/disclaimer#risk" className="underline">{t('risk disclosure')}</Link>.</p>
            </Reveal>

            <Reveal as="section"><h2 className="text-2xl font-bold text-forest-950 sm:text-3xl">{t('Location')}</h2><div className="mt-5"><MapEmbed lat={p.lat} lng={p.lng} title={p.name} address={`${p.areaName}, ${p.city}, ${p.state}`} /></div><Nearby items={p.nearby} /></Reveal>
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="card overflow-hidden">
              <div className="bg-forest-900 px-6 py-5 text-white"><div className="text-sm text-white/60">{t('Participation from')} {inr(p.minInvestment)}</div><div className="font-display text-2xl font-bold">{t('Explore investment opportunity')}</div></div>
              <div className="p-6"><LeadForm key={p.id} kind="plantation" item={p} /></div>
              <div className="grid grid-cols-2 gap-2 border-t border-forest-900/10 p-4">
                <CallButton item={p} className={`btn-line !px-3 ${hasWa ? '' : 'col-span-2'}`} /><WhatsAppButton kind="plantation" item={p} className="btn-wa !px-3" />
                <button className="btn-dark col-span-2" onClick={() => openModal({ kind: 'visit', item: p })}><Send size={16} />{t('Schedule a farm visit')}</button>
                <button className="btn-line col-span-2" onClick={() => openModal({ kind: 'brochure', item: p })}><Download size={16} />{t('Download brochure')}</button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

export function Investment() {
  const t = useT();
  useSeo(t('Farm land and plantation investment — how profit sharing works'), t('Understand how revenue, eligible expenses and net profit are calculated before you participate in a plantation project.'));
  const [items, setItems] = useState([]);
  useEffect(() => { api('/plantations').then((d) => setItems(d.items)).catch(() => {}); }, []);
  const QA = [
    ['Is the 50:50 share a guaranteed return?', 'No. It is a way of dividing whatever net profit the farm actually makes. If a season makes no profit, there is nothing to divide.'],
    ['Is every project 50:50?', 'No. The ratio is set project by project. Where a landowner also contributes standing crop, for instance, the ratio may differ. The project page always states it.'],
    ['What counts as an eligible expense?', 'Only costs listed in the agreement — such as saplings, irrigation, labour, harvesting and transport. Each project page lists them.'],
    ['What if expenses are more than revenue?', 'The agreement’s loss-sharing clause applies. Typically the shortfall is carried forward and set off against later revenue before profit is shared again.'],
    ['When are payments made?', 'At the frequency in the agreement, usually once a year after the harvest accounts are closed and a project statement is issued.'],
    ['Can I see the farm first?', 'Yes, and you should. Use “Schedule a farm visit” on any project page.'],
  ];
  return (
    <>
      <PageHero title={t('Investing alongside a plantation')} text={t('How land, management and money come together — and exactly how the proceeds are divided.')} image="/img/p50.webp" crumbs={[{ name: t('nav.investment') }]} />
      <section className="wrap grid items-start gap-12 py-16 lg:grid-cols-2 lg:py-24">
        <div>
          <h2 className="h-sec">{t('The model in one line')}</h2>
          <p className="mt-5 font-display text-2xl font-bold leading-snug text-forest-700 sm:text-3xl">{t('Land + plantation management + investment + profit sharing')}</p>
          <p className="lead mt-5">{t('A landowner provides land. An operating partner plants and runs the farm. Participants fund the work. When produce is sold, eligible expenses are deducted and the net profit is divided between the parties in the agreed ratio.')}</p>
          <div className="mt-8 rounded-3xl bg-forest-900 p-6 sm:p-8"><ProfitFlow /></div>
        </div>
        <div className="space-y-6 lg:sticky lg:top-24">
          <ShareCalculator share={{ investorPct: 50, operatorPct: 50, investorLabel: 'Investor / Landowner', operatorLabel: 'Operating Partner / Project Manager' }} />
        </div>
      </section>
      <section className="bg-paper-dark py-16 sm:py-24">
        <div className="wrap">
          <SectionHead title={t('What every project page tells you')} text={t('If any of these is missing or unclear, ask before you sign.')} />
          <div className="grid gap-x-10 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {['Who owns the land', 'Who funds the project', 'Who manages the plantation', 'Investment amount', 'Eligible expenses', 'How revenue is calculated', 'Definition of net profit', 'Profit-sharing ratio', 'Loss-sharing mechanism', 'Payment frequency', 'Project duration', 'Exit conditions', 'Agreement terms', 'Risk disclosures'].map((x, i) => (
              <Reveal key={x} delay={(i % 3) * 0.05} className="flex items-center gap-3 border-b border-forest-900/15 py-3 font-semibold"><span className="h-2 w-2 rounded-full bg-marigold" />{t(x)}</Reveal>
            ))}
          </div>
        </div>
      </section>
      <section className="wrap py-16 sm:py-24">
        <SectionHead title={t('Questions people ask first')} />
        <div className="grid gap-4 md:grid-cols-2">
          {QA.map(([q, a], i) => <Reveal key={q} delay={(i % 2) * 0.08} className="card p-6"><h3 className="text-lg font-bold text-forest-950">{t(q)}</h3><p className="mt-2 leading-relaxed text-ink/70">{t(a)}</p></Reveal>)}
        </div>
      </section>
      <section className="wrap pb-16 sm:pb-24">
        <SectionHead title={t('Open projects')} action={<Link to="/plantation" className="btn-line">{t('All plantation projects')}</Link>} />
        <div className="grid gap-6 lg:grid-cols-2">{items.slice(0, 4).map((p, i) => <PlantationCard key={p.id} p={p} index={i} />)}</div>
      </section>
      <section className="wrap pb-20 sm:pb-28" id="enquire">
        <div className="grid overflow-hidden rounded-[2.5rem] bg-forest-900 text-white lg:grid-cols-2">
          <div className="p-8 sm:p-12"><h2 className="text-3xl font-extrabold sm:text-4xl">{t('Explore investment opportunity')}</h2><p className="mt-3 text-white/70">{t('Tell us your range and preferred location. Our investment desk shares the agreement draft, expense schedule and visit dates.')}</p>
            <p className="mt-6 rounded-2xl border border-marigold/40 bg-marigold/10 p-4 text-sm text-white/85">{t('Plantation agreements and any financial offering should be reviewed by your own legal and financial advisers. Nothing on this site is a guarantee of profit.')}</p></div>
          <div className="bg-white p-6 text-ink sm:p-10"><LeadForm kind="plantation" plantations={items} /></div>
        </div>
      </section>
    </>
  );
}
