import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bath, BedDouble, Building2, CalendarClock, CarFront, CheckCircle2, Droplets, BadgeCheck, FileCheck2, GitCompareArrows, GraduationCap, Heart, Hospital, Landmark, MapPin, Maximize2, Plane, Route, Send, Share2, ShoppingBag, Sofa, Sprout, TrainFront, Zap, Bus, Briefcase } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { fmtDate, inr, priceSuffix, STATUS_LABEL, TYPE_LABEL, TYPE_PATH } from '../lib/util';
import { Breadcrumbs, CallButton, Empty, ease, Loading, MapEmbed, Reveal, useSeo, useHasWhatsApp, WhatsAppButton } from '../components/ui';
import Gallery from '../components/Gallery';
import Panorama from '../components/Panorama';
import Recommendations from '../components/Recommendations';
import { useI18n, useT } from '../i18n';
import { rememberView } from '../lib/recent';
import { CTA, LeadForm } from '../components/LeadForm';

export const NEARBY_ICON = { School: GraduationCap, Hospital, Shopping: ShoppingBag, Transport: Bus, Railway: TrainFront, Airport: Plane, 'Business hub': Briefcase, Road: Route };

export function Nearby({ items = [] }) {
  const t = useT();
  if (!items.length) return null;
  return (
    <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
      {items.map((n) => { const I = NEARBY_ICON[n.type] || Landmark; return (
        <li key={n.type + n.name} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-soft">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-paper text-forest-700"><I size={18} /></span>
          <span className="min-w-0 flex-1"><span className="block text-xs text-ink/50">{t(n.type)}</span><span className="block truncate font-semibold">{n.name}</span></span>
          <span className="shrink-0 text-sm font-semibold text-clay">{n.distance}</span>
        </li>
      ); })}
    </ul>
  );
}

const Fact = ({ icon: I, label, value }) => (value || value === 0) && value !== '' ? (
  <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest-900/[.07] text-forest-700"><I size={18} /></span><div><div className="text-xs text-ink/50">{label}</div><div className="font-semibold">{value}</div></div></div>
) : null;
function Row({ k, v }) { const t = useT(); return v ? <div className="flex justify-between gap-6 border-b border-forest-900/10 py-3 last:border-0"><dt className="text-ink/60">{t(k)}</dt><dd className="text-right font-semibold">{v}</dd></div> : null; }
const Block = ({ title, children, id }) => <Reveal as="section" className="scroll-mt-28 border-t border-forest-900/10 py-10 first:border-0 first:pt-0" ><h2 id={id} className="text-2xl font-bold text-forest-950 sm:text-3xl">{title}</h2>{children}</Reveal>;

export default function PropertyDetail() {
  const { slug } = useParams();
  const { saved, compare, toggleSaved, toggleCompare, openModal, setPageItem, toast } = useApp();
  const { t, lang } = useI18n();
  const hasWa = useHasWhatsApp();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { setData(null); setErr(''); api(`/properties/${slug}`).then(setData).catch((e) => setErr(e.message)); }, [slug]);
  const p = data?.item;
  // Listing text in the visitor's language when a translation was supplied (Admin → Properties);
  // otherwise the English original, marked as such.
  const tr = p?.i18n?.[lang] || {};
  const title = tr.title || p?.title;
  const description = tr.description || p?.description;
  const englishOnly = lang !== 'en' && p && !tr.description;
  useEffect(() => { if (p) { setPageItem({ item: p, kind: p.listingType }); rememberView(p.id); } return () => setPageItem(null); }, [p]); // eslint-disable-line
  useSeo(p ? `${title} — ${p.areaName}, ${p.city}` : '', description?.slice(0, 155));

  if (err) return <div className="wrap pb-24 pt-36"><Empty title={t('This listing is not available')} text={err} action={<Link to="/buy" className="btn-dark">{t('Browse properties')}</Link>} /></div>;
  if (!p) return <Loading />;
  const kind = p.listingType;
  const gone = p.status !== 'available';
  const share = async () => { try { if (navigator.share) await navigator.share({ title: p.title, url: window.location.href }); else { await navigator.clipboard.writeText(window.location.href); toast(t('Link copied')); } } catch { /* cancelled */ } };

  return (
    <>
      <div className="bg-forest-950 pb-40 pt-28 text-white sm:pt-32">
        <div className="wrap">
          <Breadcrumbs light items={[{ name: { buy: 'Buy', rent: 'Rent', lease: 'Lease Land' }[kind], to: TYPE_PATH[kind] }, { name: p.category, to: `${TYPE_PATH[kind]}?${kind === 'lease' ? 'subType=' + encodeURIComponent(p.subType) : 'category=' + p.category}` }, { name: p.title }]} />
          <div className="mt-6 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-wrap gap-2">
                <span className="chip bg-marigold text-forest-950">{t(TYPE_LABEL[kind])}</span>
                <span className={`chip ${gone ? 'bg-clay' : 'bg-white/15'}`}>{t(STATUS_LABEL[p.status])}</span>
                <span className="chip bg-white/15">{p.subType || p.category}</span>
                <span className="chip bg-white/15">ID {p.id}</span>
                {p.verified && <span className="chip bg-leaf text-forest-950"><BadgeCheck size={13} />{t('Documents verified')}</span>}
              </motion.div>
              <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease }} className="mt-4 max-w-3xl text-3xl font-extrabold leading-tight sm:text-5xl" lang={tr.title ? lang : 'en'}>{title}</motion.h1>
              <p className="mt-3 flex items-center gap-2 text-white/70"><MapPin size={17} className="text-marigold" />{p.address}</p>
              {p.project && <p className="mt-2 text-sm text-white/70">{t('Part of')} <Link to={`/projects/${p.project.slug}`} className="font-semibold text-marigold underline">{p.project.name}</Link> · {t(p.project.category)}</p>}
            </div>
            <motion.div initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, delay: 0.1, ease }} className="shrink-0 lg:text-right">
              <div className="font-display text-4xl font-extrabold text-marigold sm:text-5xl">{inr(p.price)}</div>
              <div className="text-white/60">{priceSuffix(p) || (p.builtUpArea ? `${inr(Math.round(p.price / p.builtUpArea), { short: false })} per sq ft` : `${Number(p.area).toLocaleString('en-IN')} ${p.areaUnit}`)}</div>
            </motion.div>
          </div>
        </div>
      </div>

      <div className="wrap -mt-32 pb-20">
        <Gallery images={p.images} title={p.title} />
        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={() => toggleSaved(p.id)} className="btn-line !py-2 text-sm"><Heart size={16} className={saved.includes(p.id) ? 'fill-clay text-clay' : ''} />{saved.includes(p.id) ? t('Saved') : t('Save')}</button>
          <button onClick={() => toggleCompare(p.id)} className="btn-line !py-2 text-sm"><GitCompareArrows size={16} />{compare.includes(p.id) ? t('In compare list') : t('Compare')}</button>
          <button onClick={share} className="btn-line !py-2 text-sm"><Share2 size={16} />{t('Share')}</button>
        </div>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_24rem]">
          <div className="min-w-0">
            <div className="grid grid-cols-2 gap-5 rounded-3xl bg-white p-6 shadow-soft sm:grid-cols-3">
              <Fact icon={Maximize2} label={t(kind === 'lease' ? 'Land area' : 'Area')} value={`${Number(p.area).toLocaleString('en-IN')} ${t(p.areaUnit)}`} />
              <Fact icon={Building2} label={t('Built-up area')} value={p.builtUpArea ? `${p.builtUpArea.toLocaleString('en-IN')} ${t('sq ft')}` : ''} />
              <Fact icon={BedDouble} label={t('Bedrooms')} value={p.bedrooms || ''} />
              <Fact icon={Bath} label={t('Bathrooms')} value={p.bathrooms || ''} />
              <Fact icon={CarFront} label={t('Parking')} value={p.parking ? t('{n} covered', { n: p.parking }) : ''} />
              <Fact icon={Sofa} label={t('Furnishing')} value={p.furnishing && t(p.furnishing)} />
              <Fact icon={CalendarClock} label={t('Available from')} value={p.availableFrom} />
              <Fact icon={FileCheck2} label={t('Documents')} value={p.docStatus} />
              <Fact icon={Sprout} label={t('Intended use')} value={p.lease?.intendedUse} />
            </div>

            <div className="mt-10">
              <Block title={t('About this property')}>
                <p className="mt-4 max-w-3xl text-lg leading-relaxed text-ink/75" lang={englishOnly ? 'en' : lang} data-testid="listing-description">{description}</p>
                {englishOnly && <p className="mt-2 text-xs text-ink/50" data-testid="english-only">{t('This description is available in English only.')}</p>}
                <p className="mt-3 text-sm text-ink/50">Listed {fmtDate(p.createdAt)} · viewed {p.views} times</p>
              </Block>

              {kind === 'rent' && p.rent && (
                <Block title={t('Rental terms')}>
                  <dl className="mt-4 rounded-3xl bg-white px-6 py-2 shadow-soft">
                    <Row k="Monthly rent" v={inr(p.price, { short: false })} />
                    <Row k="Security deposit" v={p.rent.deposit ? inr(p.rent.deposit, { short: false }) : ''} />
                    <Row k="Maintenance charges" v={p.rent.maintenance ? `${inr(p.rent.maintenance, { short: false })} ${t('/ month')}` : t('Included in rent')} />
                    <Row k="Property size" v={`${Number(p.area).toLocaleString('en-IN')} ${t(p.areaUnit)}`} />
                    <Row k="Furnishing" v={p.furnishing && t(p.furnishing)} />
                    <Row k="Available from" v={p.availableFrom} />
                    <Row k="Lease duration" v={p.rent.leaseDuration} />
                    <Row k="Tenant requirements" v={p.rent.tenantPref} />
                  </dl>
                </Block>
              )}

              {kind === 'lease' && p.lease && (
                <Block title={t('Lease terms and land details')}>
                  <dl className="mt-4 rounded-3xl bg-white px-6 py-2 shadow-soft">
                    <Row k="Land area" v={`${p.area} ${t(p.areaUnit)}`} />
                    <Row k="Lease amount" v={`${inr(p.price, { short: false })} ${p.priceUnit ? t(p.priceUnit) : ''}`} />
                    <Row k="Lease period" v={p.lease.period} />
                    <Row k="Advance / security deposit" v={p.lease.advance ? inr(p.lease.advance, { short: false }) : ''} />
                    <Row k="Intended use" v={p.lease.intendedUse} />
                    <Row k="Ownership / document status" v={p.docStatus} />
                  </dl>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    {[[Droplets, 'Water', p.lease.water], [Zap, 'Electricity', p.lease.electricity], [Route, 'Road connectivity', p.lease.road], [Sprout, 'Soil / land', p.lease.soil]].filter((x) => x[2]).map(([I, k, v]) => (
                      <div key={k} className="rounded-2xl bg-forest-900 p-5 text-white"><I className="text-marigold" size={22} /><div className="mt-3 text-xs text-white/55">{t(k)}</div><div className="font-semibold">{v}</div></div>
                    ))}
                  </div>
                </Block>
              )}

              {p.amenities?.length > 0 && (
                <Block title={t('Amenities')}>
                  <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {p.amenities.map((a, i) => <motion.li key={a} initial={{ opacity: 0, scale: 0.9 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.04 }} className="flex items-center gap-2.5 rounded-2xl bg-white px-4 py-3 font-medium shadow-soft"><CheckCircle2 size={18} className="shrink-0 text-forest-600" />{t(a)}</motion.li>)}
                  </ul>
                </Block>
              )}

              {p.floorPlan && (
                <Block title={t('Floor plan')}>
                  <div className="mt-5 overflow-hidden rounded-3xl bg-white p-4 shadow-soft"><img src={p.floorPlan} alt={t('Floor plan of {title}', { title })} loading="lazy" className="w-full" /></div>
                  <button className="btn-line mt-4 !py-2.5 text-sm" onClick={() => openModal({ kind: 'floorplan', item: p })}>{t('Get the detailed floor plan')}</button>
                </Block>
              )}

              {p.pano && (
                <Block title={t('Look around')}>
                  <div className="mt-5"><Panorama src={p.pano} title={p.title} /></div>
                </Block>
              )}

              {p.video && (
                <Block title={t('Video walkthrough')}>
                  <div className="mt-5 aspect-video overflow-hidden rounded-3xl bg-forest-950">
                    {/youtu/.test(p.video) ? <iframe title={t('Property video')} loading="lazy" className="h-full w-full" allowFullScreen src={`https://www.youtube-nocookie.com/embed/${(p.video.match(/(?:v=|be\/|embed\/)([\w-]{11})/) || [])[1] || ''}`} /> : <video controls preload="none" className="h-full w-full" src={p.video} />}
                  </div>
                </Block>
              )}

              <Block title={t('Location and neighbourhood')}>
                <div className="mt-5"><MapEmbed lat={p.lat} lng={p.lng} title={p.title} address={p.address} /></div>
                <Nearby items={p.nearby} />
              </Block>

              <Block title={t('Listed by')}>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-6 shadow-soft">
                  <div className="flex items-center gap-4"><span className="grid h-14 w-14 place-items-center rounded-full bg-forest-900 font-display text-xl font-bold text-marigold">{(p.owner?.name || 'O')[0]}</span><div><div className="font-display text-lg font-bold">{p.owner?.name || 'Owner'}</div><div className="text-sm text-ink/60">{p.owner?.type || 'Owner'} · contact through our team</div></div></div>
                  <button className="btn-dark" onClick={() => openModal({ kind: 'enquiry', type: kind, item: p })}>{t(CTA[kind])}</button>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink/50">{t('Details are provided by the owner or developer. Please verify title, approvals, measurements and dues independently before paying any amount. See our')} <Link className="underline" to="/disclaimer">{t('disclaimer')}</Link>.</p>
              </Block>
            </div>
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="card overflow-hidden">
              <div className="bg-forest-900 px-6 py-5 text-white"><div className="text-sm text-white/60">{gone ? t('This property is {status}', { status: t(STATUS_LABEL[p.status]).toLowerCase() }) : t('Interested in this property?')}</div><div className="font-display text-2xl font-bold">{gone ? t('Ask about similar options') : t(CTA[kind])}</div></div>
              <div className="p-6"><LeadForm key={p.id} kind={kind} item={p} /></div>
              <div className="grid grid-cols-2 gap-2 border-t border-forest-900/10 p-4">
                <CallButton item={p} className={`btn-line !px-3 ${hasWa ? '' : 'col-span-2'}`} />
                <WhatsAppButton kind={kind} item={p} className="btn-wa !px-3" />
                <button className="btn-dark col-span-2" onClick={() => openModal({ kind: 'visit', item: p })}><Send size={16} />{t('cta.visit')}</button>
              </div>
            </div>
          </aside>
        </div>

        <Recommendations forId={p.id} />
      </div>
    </>
  );
}
