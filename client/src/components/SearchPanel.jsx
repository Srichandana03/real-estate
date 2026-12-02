import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search } from 'lucide-react';
import { qs } from '../lib/api';
import { useApp } from '../lib/store';
import { inr } from '../lib/util';
import { useT } from '../i18n';

export const MODES = {
  buy: { label: 'Buy', path: '/buy', types: ['Apartment', 'House', 'Villa', 'Plot', 'Land', 'Commercial'], budgets: [2500000, 5000000, 7500000, 10000000, 20000000, 50000000, 100000000] },
  rent: { label: 'Rent', path: '/rent', types: ['Apartment', 'House', 'Villa', 'Commercial'], budgets: [10000, 20000, 40000, 75000, 100000, 200000] },
  lease: { label: 'Lease', path: '/lease-land', types: ['Agricultural land', 'Plantation land', 'Commercial land', 'Industrial land', 'Farm land'], budgets: [20000, 50000, 100000, 1000000, 5000000] },
  plantation: { label: 'Plantation / Investment', path: '/plantation', types: [], budgets: [500000, 1000000, 2500000, 5000000] },
};

export default function SearchPanel({ mode, onMode }) {
  const nav = useNavigate();
  const { config } = useApp();
  const t = useT();
  const [type, setType] = useState('');
  const [q, setQ] = useState('');
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const m = MODES[mode];
  const places = [...new Set([...(config?.cities || []).map((c) => c.name), ...(config?.areas || [])])];

  function submit(e) {
    e.preventDefault();
    const params = mode === 'plantation' ? { q, maxPrice: max } : { q, minPrice: min, maxPrice: max, ...(mode === 'lease' ? { subType: type } : { category: type }) };
    nav(m.path + qs(params));
  }
  const pick = (k) => { onMode(k); setType(''); setMin(''); setMax(''); };

  return (
    <form onSubmit={submit} className="rounded-[2rem] bg-white/95 p-3 shadow-lift backdrop-blur sm:p-4" role="search" aria-label={t('Property search')}>
      <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-full bg-forest-900/[.07] p-1" role="tablist" aria-label={t('Looking for')}>
        {Object.entries(MODES).map(([k, v]) => (
          <button type="button" key={k} role="tab" aria-selected={mode === k} onClick={() => pick(k)} className={`relative flex-1 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold transition-colors sm:text-[15px] ${mode === k ? 'text-white' : 'text-forest-900/70 hover:text-forest-900'}`}>
            {mode === k && <motion.span layoutId="search-pill" className="absolute inset-0 rounded-full bg-forest-900" transition={{ type: 'spring', stiffness: 320, damping: 30 }} />}
            <span className="relative">{t(v.label)}</span>
          </button>
        ))}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_.8fr_.8fr_auto]">
        <label className="block"><span className="sr-only">{t('Location')}</span>
          <input list="places" className="field !rounded-2xl" placeholder={t('City, area, district or state')} value={q} onChange={(e) => setQ(e.target.value)} />
          <datalist id="places">{places.map((p) => <option key={p} value={p} />)}</datalist>
        </label>
        <label className={`block ${m.types.length ? '' : 'opacity-50'}`}><span className="sr-only">{t('Property type')}</span>
          <select className="field !rounded-2xl" value={type} onChange={(e) => setType(e.target.value)} disabled={!m.types.length}>
            <option value="">{m.types.length ? t('Any property type') : t('Plantation projects')}</option>
            {m.types.map((x) => <option key={x} value={x}>{t(x)}</option>)}
          </select>
        </label>
        <label className="block"><span className="sr-only">{t('Minimum budget')}</span>
          <select className="field !rounded-2xl" value={min} onChange={(e) => setMin(e.target.value)} disabled={mode === 'plantation'}><option value="">{t('Min budget')}</option>{m.budgets.map((b) => <option key={b} value={b}>{inr(b)}</option>)}</select>
        </label>
        <label className="block"><span className="sr-only">{t('Maximum budget')}</span>
          <select className="field !rounded-2xl" value={max} onChange={(e) => setMax(e.target.value)}><option value="">{t('Max budget')}</option>{m.budgets.map((b) => <option key={b} value={b}>{inr(b)}</option>)}</select>
        </label>
        <button className="btn-gold !rounded-2xl sm:col-span-2 lg:col-span-1"><Search size={18} />{t('Search')}</button>
      </div>
    </form>
  );
}
