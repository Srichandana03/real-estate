import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ease } from './ui';
import { useT } from '../i18n';

const FLOWS = {
  Buyers: ['Search', 'View property', 'Enquire', 'Site visit', 'Deal'],
  Tenants: ['Search', 'View house', 'Enquire', 'Visit', 'Rental agreement'],
  'Land lessees': ['Find land', 'Review details', 'Site visit', 'Negotiate', 'Lease agreement'],
  'Plantation participants': ['Explore project', 'Review terms', 'Site visit', 'Agreement', 'Plantation operations', 'Revenue', 'Eligible expenses', 'Net profit', 'Profit sharing'],
  'Property owners': ['Submit property', 'Verification', 'Approval', 'Listing', 'Enquiries', 'Deal'],
};

// The steps really are a sequence, so they are numbered and joined by a line that draws itself.
export default function HowItWorks() {
  const t = useT();
  const [tab, setTab] = useState('Buyers');
  const steps = FLOWS[tab];
  return (
    <div>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2" role="tablist">
        {Object.keys(FLOWS).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`relative shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${tab === k ? 'text-forest-950' : 'text-white/70 hover:text-white'}`}>
            {tab === k && <motion.span layoutId="hiw-pill" className="absolute inset-0 rounded-full bg-marigold" transition={{ type: 'spring', stiffness: 300, damping: 28 }} />}
            <span className="relative">{t(`For ${k.toLowerCase()}`)}</span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.ol key={tab} className={`relative mt-10 grid gap-y-8 ${steps.length > 6 ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-9' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-' + steps.length}`} initial="hide" animate="show" exit="hide" variants={{ show: { transition: { staggerChildren: 0.09 } } }}>
          <motion.span aria-hidden className="absolute left-0 right-0 top-6 hidden h-px origin-left bg-white/25 lg:block" variants={{ hide: { scaleX: 0 }, show: { scaleX: 1, transition: { duration: 0.9, ease } } }} />
          {steps.map((s, i) => (
            <motion.li key={s} className="relative pr-4" variants={{ hide: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease } } }}>
              <span className="relative grid h-12 w-12 place-items-center rounded-full bg-forest-950 font-display text-lg font-bold text-marigold ring-1 ring-marigold/60">{i + 1}</span>
              <span className="mt-3 block font-display text-lg font-bold leading-tight text-white">{t(s)}</span>
            </motion.li>
          ))}
        </motion.ol>
      </AnimatePresence>
      {/* keep Tailwind from purging the dynamic column classes */}
      <span className="hidden lg:grid-cols-5 lg:grid-cols-6 lg:grid-cols-9" />
    </div>
  );
}
