import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BadgeCheck, Bath, BedDouble, CarFront, GitCompareArrows, Heart, MapPin, Maximize2, Sprout, Star, Timer } from 'lucide-react';
import { useApp } from '../lib/store';
import { inr, priceSuffix, srcSet, STATUS_LABEL, TYPE_LABEL } from '../lib/util';
import { ease } from './ui';
import { useI18n } from '../i18n';

const typeTone = { buy: 'bg-forest-900 text-white', rent: 'bg-marigold text-forest-950', lease: 'bg-clay text-white' };

export function PropertyCard({ p, index = 0 }) {
  const { saved, compare, toggleSaved, toggleCompare } = useApp();
  const { t, lang } = useI18n();
  const title = p.i18n?.[lang]?.title || p.title;
  const isSaved = saved.includes(p.id);
  const inCompare = compare.includes(p.id);
  const gone = p.status !== 'available';
  return (
    <motion.article layout initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.6, delay: (index % 3) * 0.08, ease }}
      className="group relative flex flex-col overflow-hidden rounded-3xl bg-white shadow-soft transition-shadow duration-500 hover:shadow-lift">
      <div className="relative aspect-[4/3] overflow-hidden">
        <img src={p.images?.[0]} srcSet={srcSet(p.images?.[0])} sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 92vw" alt={`${p.title} — ${p.areaName}, ${p.city}`} loading="lazy" decoding="async" className={`h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-110 ${gone ? 'grayscale' : ''}`} />
        <div className="absolute inset-0 bg-gradient-to-t from-forest-950/70 via-transparent to-transparent" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className={`chip ${typeTone[p.listingType]}`}>{t(TYPE_LABEL[p.listingType])}</span>
          {p.featured && <span className="chip bg-white text-forest-950"><Star size={12} className="fill-marigold text-marigold" />{t('Featured')}</span>}
          {gone && <span className="chip bg-ink text-white">{t(STATUS_LABEL[p.status])}</span>}
        </div>
        <div className="absolute right-3 top-3 z-10 flex gap-1.5">
          <button onClick={() => toggleCompare(p.id)} aria-pressed={inCompare} aria-label={inCompare ? t('Remove from compare') : t('Add to compare')} className={`grid h-9 w-9 place-items-center rounded-full backdrop-blur transition hover:scale-110 ${inCompare ? 'bg-marigold text-forest-950' : 'bg-white/85 text-forest-950'}`}><GitCompareArrows size={16} /></button>
          <motion.button whileTap={{ scale: 0.7 }} onClick={() => toggleSaved(p.id)} aria-pressed={isSaved} aria-label={isSaved ? t('Remove from saved') : t('Save property')} className="grid h-9 w-9 place-items-center rounded-full bg-white/85 text-forest-950 backdrop-blur transition hover:scale-110"><Heart size={16} className={isSaved ? 'fill-clay text-clay' : ''} /></motion.button>
        </div>
        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
          <div><span className="font-display text-2xl font-extrabold">{inr(p.price)}</span>{priceSuffix(p) && <span className="ml-1 text-sm text-white/80">{t(priceSuffix(p))}</span>}</div>
          <span className="text-xs text-white/70">{p.id}</span>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg font-bold leading-snug text-forest-950"><Link to={`/property/${p.slug}`} className="after:absolute after:inset-0" lang={title !== p.title ? lang : 'en'}>{title}</Link></h3>
        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink/60"><MapPin size={14} className="shrink-0 text-clay" />{p.areaName}, {p.city}{p.verified && <span className="ml-auto flex items-center gap-1 font-semibold text-forest-600"><BadgeCheck size={15} />{t('Verified')}</span>}</p>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-forest-900/10 pt-4 text-sm text-ink/75">
          {p.bedrooms > 0 && <span className="flex items-center gap-1.5"><BedDouble size={16} className="text-forest-700" />{t('{n} bed', { n: p.bedrooms })}</span>}
          {p.bathrooms > 0 && <span className="flex items-center gap-1.5"><Bath size={16} className="text-forest-700" />{t('{n} bath', { n: p.bathrooms })}</span>}
          <span className="flex items-center gap-1.5"><Maximize2 size={15} className="text-forest-700" />{Number(p.area).toLocaleString('en-IN')} {t(p.areaUnit)}</span>
          {p.parking > 0 && <span className="flex items-center gap-1.5"><CarFront size={16} className="text-forest-700" />{p.parking}</span>}
          {p.lease?.period && <span className="flex items-center gap-1.5"><Timer size={15} className="text-forest-700" />{p.lease.period}</span>}
        </div>
      </div>
    </motion.article>
  );
}

export function PlantationCard({ p, index = 0 }) {
  const { t } = useI18n();
  return (
    <motion.article initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.6, delay: (index % 2) * 0.1, ease }}
      className="group relative grid overflow-hidden rounded-3xl bg-forest-900 text-white shadow-soft sm:grid-cols-[1fr_1.15fr]">
      <div className="relative min-h-56 overflow-hidden">
        <img src={p.images?.[0]} srcSet={srcSet(p.images?.[0])} sizes="(min-width: 1024px) 300px, 92vw" alt={`${p.name} plantation in ${p.city}`} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1400ms] group-hover:scale-110" />
        <span className="chip absolute left-3 top-3 bg-marigold text-forest-950"><Sprout size={13} />{t('{a} of {b} acres open', { a: p.availableArea, b: p.totalArea })}</span>
      </div>
      <div className="flex flex-col p-6">
        <h3 className="text-2xl font-bold leading-tight"><Link to={`/plantation/${p.slug}`} className="after:absolute after:inset-0">{p.name}</Link></h3>
        <p className="mt-1.5 flex items-center gap-1.5 text-sm text-white/65"><MapPin size={14} className="text-marigold" />{p.areaName}, {p.city}, {p.state}</p>
        <p className="mt-3 text-sm text-white/75">{p.plantationType}</p>
        {/* the split bar is the one-glance summary of the agreement */}
        <div className="mt-5">
          <div className="flex h-2.5 overflow-hidden rounded-full bg-white/10">
            <motion.div className="bg-marigold" initial={{ width: 0 }} whileInView={{ width: `${p.share.investorPct}%` }} viewport={{ once: true }} transition={{ duration: 1.1, ease, delay: 0.2 }} />
            <motion.div className="bg-leaf" initial={{ width: 0 }} whileInView={{ width: `${p.share.operatorPct}%` }} viewport={{ once: true }} transition={{ duration: 1.1, ease, delay: 0.2 }} />
          </div>
          <div className="mt-2 flex justify-between text-xs text-white/70"><span><b className="text-marigold">{p.share.investorPct}%</b> {p.share.investorLabel}</span><span><b className="text-leaf">{p.share.operatorPct}%</b> operator</span></div>
        </div>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <div><div className="text-xs text-white/55">{t('Participation from')}</div><div className="font-display text-xl font-extrabold">{inr(p.minInvestment)}</div></div>
          <div className="text-right text-xs text-white/55">Duration<br /><span className="text-sm font-semibold text-white">{p.duration}</span></div>
        </div>
      </div>
    </motion.article>
  );
}

export function ProjectCard({ p, index = 0 }) {
  const { t } = useI18n();
  return (
    <motion.article initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.6, delay: (index % 3) * 0.08, ease }}
      className="group relative h-[26rem] overflow-hidden rounded-3xl shadow-soft">
      <img src={p.gallery?.[0]} srcSet={srcSet(p.gallery?.[0])} sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 92vw" alt={`${p.name} in ${p.areaName}, ${p.city}`} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-[1400ms] group-hover:scale-110" />
      <div className="absolute inset-0 bg-gradient-to-t from-forest-950 via-forest-950/40 to-transparent" />
      <div className="absolute left-4 top-4 flex gap-1.5"><span className="chip bg-white text-forest-950">{t(p.category)}</span><span className="chip bg-forest-950/70 text-white backdrop-blur">{t(p.status)}</span></div>
      <div className="absolute inset-x-0 bottom-0 p-6 text-white">
        <h3 className="text-2xl font-bold leading-tight"><Link to={`/projects/${p.slug}`} className="after:absolute after:inset-0">{p.name}</Link></h3>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-white/70"><MapPin size={14} className="text-marigold" />{p.areaName}, {p.city}</p>
        <div className="mt-4 flex items-end justify-between border-t border-white/15 pt-4">
          <div><div className="text-xs text-white/55">{t('Starting from')}</div><div className="font-display text-xl font-extrabold text-marigold">{inr(p.priceFrom)}</div></div>
          <span className="translate-y-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-forest-950 opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100">{t('View project')}</span>
        </div>
      </div>
    </motion.article>
  );
}

export const CardSkeleton = () => (
  <div className="overflow-hidden rounded-3xl bg-white p-0 shadow-soft"><div className="skeleton aspect-[4/3] !rounded-none" /><div className="space-y-3 p-5"><div className="skeleton h-5 w-4/5" /><div className="skeleton h-4 w-1/2" /><div className="skeleton h-4 w-full" /></div></div>
);
