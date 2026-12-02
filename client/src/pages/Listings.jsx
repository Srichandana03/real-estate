import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BookmarkPlus, LayoutGrid, Map as MapIcon, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api, qs } from '../lib/api';
import { useApp } from '../lib/store';
import { inr } from '../lib/util';
import { Empty, PageHero, useSeo } from '../components/ui';
import { CardSkeleton, PropertyCard } from '../components/Cards';
import { MODES } from '../components/SearchPanel';
import ResultsMap from '../components/ResultsMap';
import { useT } from '../i18n';

const PAGE = {
  buy: { title: 'Properties for sale', text: 'Apartments, flats, villas, independent houses, plots, commercial property and agricultural land.', img: '/img/p24.webp', crumb: 'Buy', priceLabel: 'Price', areaLabel: 'Area (sq ft)', sold: 'sold',
    categories: ['Apartment', 'House', 'Villa', 'Plot', 'Commercial', 'Land'], subTypes: ['1 BHK', '2 BHK', '3 BHK', '4 BHK', 'Villa', 'Independent house', 'Residential plot', 'Gated community plot', 'Investment plot', 'Shop', 'Office', 'Agricultural land', 'Farm land', 'Plantation land'],
    seo: ['Properties for sale — apartments, villas, plots and farm land', 'Browse verified apartments, villas, independent houses, plots, commercial property and agricultural land for sale.'] },
  rent: { title: 'Houses and apartments for rent', text: 'Rental houses, apartments, villas, shops and offices — with deposit and maintenance shown.', img: '/img/p21.webp', crumb: 'Rent', priceLabel: 'Monthly rent', areaLabel: 'Area (sq ft)', sold: 'rented',
    categories: ['Apartment', 'House', 'Villa', 'Commercial'], subTypes: ['1 BHK', '2 BHK', '3 BHK', 'Villa', 'Independent house', 'Shop', 'Office'],
    seo: ['Houses and apartments for rent', 'Find rental houses, apartments, villas, shops and offices with rent, deposit and maintenance shown upfront.'] },
  lease: { title: 'Land for lease', text: 'Agricultural, plantation, commercial and industrial land available on long-term lease.', img: '/img/p47.webp', crumb: 'Lease Land', priceLabel: 'Lease amount', areaLabel: 'Land area (acres)', sold: 'leased',
    categories: [], subTypes: ['Agricultural land', 'Plantation land', 'Commercial land', 'Industrial land', 'Farm land'],
    seo: ['Land for lease — agricultural, plantation, commercial and industrial', 'Agricultural land for lease with water, power, road and soil details. Long-term lease options from verified landowners.'] },
};
const SORTS = [['featured', 'Featured'], ['latest', 'Latest'], ['price-asc', 'Price — low to high'], ['price-desc', 'Price — high to low'], ['area', 'Area'], ['popular', 'Most popular']];

const Sel = ({ g, set, k, label, children }) => (<div><label className="label" htmlFor={`f-${k}`}>{label}</label><select id={`f-${k}`} className="field !py-2.5" value={g(k)} onChange={(e) => set(k, e.target.value)}>{children}</select></div>);
// aria labels stay in English ("Minimum Built-up area (sq ft)") so they work as stable test hooks;
// the visible label and placeholders are translated.
const Pair = ({ g, set, a, b, label, aria, opts, t }) => (
  <div><span className="label">{label}</span>
    <div className="grid grid-cols-2 gap-2">
      {opts ? [a, b].map((k, i) => <select key={k} aria-label={`${i ? 'Maximum' : 'Minimum'} ${aria}`} className="field !px-3 !py-2.5" value={g(k)} onChange={(e) => set(k, e.target.value)}><option value="">{i ? t('Max') : t('Min')}</option>{opts.map((o) => <option key={o} value={o}>{inr(o)}</option>)}</select>)
        : [a, b].map((k, i) => <input key={k} aria-label={`${i ? 'Maximum' : 'Minimum'} ${aria}`} type="number" min={0} className="field !px-3 !py-2.5" placeholder={i ? t('Max') : t('Min')} defaultValue={g(k)} onBlur={(e) => set(k, e.target.value)} onKeyDown={(e) => e.key === 'Enter' && set(k, e.target.value)} />)}
    </div>
  </div>
);

function Filters({ type, sp, set, reset }) {
  const { config } = useApp();
  const t = useT();
  const P = PAGE[type];
  const g = (k) => sp.get(k) || '';
  const amen = g('amenities') ? g('amenities').split(',') : [];
  return (
    <div className="grid gap-5">
      <div className="relative"><Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink/40" />
        <input key={g('q')} aria-label={t('Search by location or property ID')} className="field !pl-11" placeholder={t('City, area, district, state or ID')} defaultValue={g('q')} onBlur={(e) => set('q', e.target.value)} onKeyDown={(e) => e.key === 'Enter' && set('q', e.target.value)} />
      </div>
      {P.categories.length > 0 && <Sel g={g} set={set} k="category" label={t('Property type')}><option value="">{t('Any type')}</option>{P.categories.map((c) => <option key={c} value={c}>{t(c)}</option>)}</Sel>}
      <Sel g={g} set={set} k="subType" label={type === 'lease' ? t('Land type') : t('Configuration')}><option value="">{t('Any')}</option>{P.subTypes.map((c) => <option key={c} value={c}>{t(c)}</option>)}</Sel>
      <Sel g={g} set={set} k="city" label={t('City')}><option value="">{t('All cities')}</option>{(config?.cities || []).map((c) => <option key={c.name}>{c.name}</option>)}</Sel>
      <Pair t={t} g={g} set={set} a="minPrice" b="maxPrice" label={t(P.priceLabel)} aria={P.priceLabel} opts={MODES[type].budgets} />
      <Pair t={t} g={g} set={set} key={g('minArea') + '-' + g('maxArea')} a="minArea" b="maxArea" label={t(P.areaLabel)} aria={P.areaLabel} />
      {type !== 'lease' && <Pair t={t} g={g} set={set} key={'bu' + g('minBuiltUp') + '-' + g('maxBuiltUp')} a="minBuiltUp" b="maxBuiltUp" label={t('Built-up area (sq ft)')} aria="Built-up area (sq ft)" />}
      <Sel g={g} set={set} k="projectType" label={t('Project type')}><option value="">{t('Any (including listings not in a project)')}</option>{(config?.projectCategories || []).map((c) => <option key={c} value={c}>{t(c)}</option>)}</Sel>
      {type !== 'lease' && (<>
        <div className="grid grid-cols-2 gap-2">
          <Sel g={g} set={set} k="beds" label={t('Bedrooms')}><option value="">{t('Any')}</option>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}+</option>)}</Sel>
          <Sel g={g} set={set} k="baths" label={t('Bathrooms')}><option value="">{t('Any')}</option>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}+</option>)}</Sel>
        </div>
        <Sel g={g} set={set} k="furnishing" label={t('Furnishing')}><option value="">{t('Any')}</option>{['Fully furnished', 'Semi-furnished', 'Unfurnished'].map((f) => <option key={f} value={f}>{t(f)}</option>)}</Sel>
        <div><span className="label">{t('Amenities')}</span>
          <div className="flex flex-wrap gap-1.5">
            {(config?.amenities || []).map((a) => { const on = amen.includes(a); return (
              <button type="button" key={a} aria-pressed={on} onClick={() => set('amenities', (on ? amen.filter((x) => x !== a) : [...amen, a]).join(','))} className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${on ? 'border-forest-900 bg-forest-900 text-white' : 'border-forest-900/20 text-ink/70 hover:border-forest-900'}`}>{t(a)}</button>
            ); })}
          </div>
        </div>
      </>)}
      <Sel g={g} set={set} k="status" label={t('Availability')}><option value="">{t('Show all')}</option><option value="available">{t('Available now')}</option><option value={P.sold}>{t(P.sold[0].toUpperCase() + P.sold.slice(1))}</option></Sel>
      <div className="grid gap-2.5">
        {type !== 'lease' && <label className="flex cursor-pointer items-center gap-3 text-sm font-medium"><input type="checkbox" className="h-4 w-4 accent-forest-700" checked={g('parking') === '1'} onChange={(e) => set('parking', e.target.checked ? '1' : '')} />{t('With parking')}</label>}
        <label className="flex cursor-pointer items-center gap-3 text-sm font-medium"><input type="checkbox" className="h-4 w-4 accent-forest-700" checked={g('featured') === '1'} onChange={(e) => set('featured', e.target.checked ? '1' : '')} />{t('Featured only')}</label>
      </div>
      <button type="button" onClick={reset} className="btn-line !py-2.5 text-sm"><RotateCcw size={15} />{t('list.clear')}</button>
    </div>
  );
}

export default function Listings({ type }) {
  const P = PAGE[type];
  useSeo(...P.seo);
  const [sp, setSp] = useSearchParams();
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const key = sp.toString();
  const { user, toast, config } = useApp();
  const t = useT();
  const nav = useNavigate();
  const [view, setView] = useState('list');
  const [pins, setPins] = useState(null);
  const mapsKey = config?.mapsKey || '';
  async function saveSearch() {
    if (!user) { toast('Sign in to save searches'); return nav('/login'); }
    const parts = [...sp.entries()].filter(([k]) => k !== 'sort').map(([k, v]) => (/Price/.test(k) ? `${k === 'minPrice' ? 'from' : 'up to'} ${inr(v)}` : v));
    try { await api('/my/searches', { method: 'POST', body: { url: `${window.location.pathname}${key ? '?' + key : ''}`, label: `${P.crumb}${parts.length ? ': ' + parts.join(', ') : ' — all listings'}` } }); toast('Search saved to your account'); } catch (e) { toast(e.message, 'warn'); }
  }

  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); setSp(n, { replace: true, preventScrollReset: true }); };
  const reset = () => setSp({}, { replace: true, preventScrollReset: true });

  const query = useMemo(() => {
    const o = Object.fromEntries(sp.entries());
    const mul = type === 'lease' ? 43560 : 1; // the server compares areas in square feet
    if (o.minArea) o.minArea = Number(o.minArea) * mul;
    if (o.maxArea) o.maxArea = Number(o.maxArea) * mul;
    return o;
  }, [key, type]); // eslint-disable-line

  useEffect(() => {
    let on = true; setData(null); setPage(1);
    api('/properties' + qs({ ...query, type, limit: 9, page: 1 })).then((d) => on && setData(d)).catch(() => on && setData({ items: [], total: 0, pages: 1 }));
    return () => { on = false; };
  }, [query, type]);

  // The results map shows every matching listing, not just the loaded page.
  useEffect(() => {
    if (view !== 'map' || !mapsKey) return undefined;
    let on = true; setPins(null);
    api('/properties' + qs({ ...query, type, pins: 1 })).then((d) => on && setPins(d.pins)).catch(() => on && setPins([]));
    return () => { on = false; };
  }, [view, query, type, mapsKey]);

  async function loadMore() {
    setMore(true);
    try { const d = await api('/properties' + qs({ ...query, type, limit: 9, page: page + 1 })); setData((old) => ({ ...d, items: [...old.items, ...d.items] })); setPage(page + 1); } finally { setMore(false); }
  }
  const active = [...sp.keys()].filter((k) => k !== 'sort').length;

  return (
    <>
      <PageHero title={t(P.title)} text={t(P.text)} image={P.img} crumbs={[{ name: t(P.crumb) }]} />
      <section className="wrap grid gap-8 py-10 lg:grid-cols-[19rem_1fr] lg:py-14">
        <aside className="hidden lg:block"><div className="card sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto p-6"><Filters type={type} sp={sp} set={set} reset={reset} /></div></aside>
        <div>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-ink/70" aria-live="polite">{data ? (() => { const [before, after = ''] = t('list.found', { n: '\u0000' }).split('\u0000'); return <>{before}<b className="font-display text-2xl text-forest-950">{data.total}</b>{after}</>; })() : t('list.searching')}</p>
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn-line !py-2.5 text-sm" onClick={saveSearch}><BookmarkPlus size={16} />{t('list.saveSearch')}</button>
              {mapsKey && (
                <div className="inline-flex rounded-full border border-forest-900/15 bg-white p-1" role="group" aria-label={t('Show results as')}>
                  {[['list', 'List', LayoutGrid], ['map', 'Map', MapIcon]].map(([k, l, I]) => <button key={k} type="button" aria-pressed={view === k} data-view={k} onClick={() => setView(k)} className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ${view === k ? 'bg-forest-900 text-white' : 'text-ink/70'}`}><I size={15} />{t(l)}</button>)}
                </div>
              )}
              <button className="btn-line !py-2.5 text-sm lg:hidden" onClick={() => setDrawer(true)}><SlidersHorizontal size={16} />{t('list.filters')}{active > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-marigold px-1 text-xs text-forest-950">{active}</span>}</button>
              <label className="flex items-center gap-2 text-sm"><span className="hidden text-ink/60 sm:inline">{t('list.sortBy')}</span>
                <select aria-label="Sort listings" className="field !w-auto !rounded-full !py-2.5" value={sp.get('sort') || 'featured'} onChange={(e) => set('sort', e.target.value)}>{SORTS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</select>
              </label>
            </div>
          </div>
          {view === 'map' && mapsKey && data && data.items.length > 0 && (pins ? <div className="mb-8"><ResultsMap pins={pins} mapsKey={mapsKey} /></div> : <div className="skeleton mb-8 h-[28rem]" />)}
          {!data && <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}</div>}
          {data && data.items.length === 0 && <Empty title={t('list.none')} text={t('list.noneText')} action={<button className="btn-dark" onClick={reset}>{t('list.clear')}</button>} />}
          {data && data.items.length > 0 && (
            <motion.div layout className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              <AnimatePresence mode="popLayout">{data.items.map((p, i) => <PropertyCard key={p.id} p={p} index={i} />)}</AnimatePresence>
            </motion.div>
          )}
          {data && page < data.pages && <div className="mt-10 text-center"><button className="btn-dark" onClick={loadMore} disabled={more}>{more ? t('list.searching') : t('Show more ({n} left)', { n: data.total - data.items.length })}</button></div>}
        </div>
      </section>

      <AnimatePresence>
        {drawer && (
          <motion.div className="fixed inset-0 z-[75] bg-forest-950/60 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={(e) => e.target === e.currentTarget && setDrawer(false)}>
            <motion.div className="absolute inset-y-0 right-0 flex w-[88%] max-w-sm flex-col bg-paper" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 300, damping: 34 }}>
              <div className="flex items-center justify-between border-b border-forest-900/10 p-5"><h2 className="text-xl font-bold">{t('list.filters')}</h2><button onClick={() => setDrawer(false)} aria-label={t('Close filters')} className="rounded-full bg-forest-900/10 p-2"><X size={18} /></button></div>
              <div className="flex-1 overflow-y-auto p-5"><Filters type={type} sp={sp} set={set} reset={reset} /></div>
              <div className="border-t border-forest-900/10 p-4"><button className="btn-gold w-full" onClick={() => setDrawer(false)}>{t('list.show', { n: data?.total ?? '' })}</button></div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
