import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, Info } from 'lucide-react';
import { inr } from '../lib/util';
import { ease } from './ui';
import { useT } from '../i18n';

/**
 * Shows how money moves through a plantation project:
 * revenue → less eligible expenses → net profit → split between the two parties.
 * The split comes from each project's own agreement (it is not fixed at 50:50).
 */
export function ProfitFlow({ share = { investorPct: 50, operatorPct: 50, investorLabel: 'Investor / Landowner', operatorLabel: 'Operating Partner / Project Manager' }, light = false }) {
  const tr = useT();
  const box = light ? 'bg-white text-forest-950 shadow-soft' : 'bg-white/10 text-white backdrop-blur';
  const steps = [['Plantation revenue', 'What the produce actually sells for'], ['Less eligible project expenses', 'Only the costs listed in the agreement'], ['Net profit', 'Revenue minus eligible expenses']];
  return (
    <div className="mx-auto max-w-xl">
      {steps.map(([t, d], i) => (
        <div key={t}>
          <motion.div initial={{ opacity: 0, x: i % 2 ? 40 : -40 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.6, delay: i * 0.25, ease }} className={`rounded-2xl px-6 py-4 ${box} ${i === 2 ? '!bg-marigold !text-forest-950' : ''}`}>
            <div className="font-display text-xl font-bold">{tr(t)}</div><div className={`text-sm ${i === 2 ? 'text-forest-950/70' : light ? 'text-ink/60' : 'text-white/60'}`}>{tr(d)}</div>
          </motion.div>
          <motion.div initial={{ opacity: 0, scaleY: 0 }} whileInView={{ opacity: 1, scaleY: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.25 + 0.3 }} className={`mx-auto grid h-10 w-10 origin-top place-items-center ${light ? 'text-forest-700' : 'text-marigold'}`}><ArrowDown size={20} /></motion.div>
        </div>
      ))}
      <div className="grid grid-cols-2 gap-3">
        {[[share.investorPct, share.investorLabel, 'bg-forest-700 text-white'], [share.operatorPct, share.operatorLabel, light ? 'bg-leaf text-forest-950' : 'bg-leaf text-forest-950']].map(([pct, label, tone], i) => (
          <motion.div key={label} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.6, delay: 0.9 + i * 0.15, ease }} className={`rounded-2xl px-5 py-4 ${tone}`}>
            <div className="font-display text-4xl font-extrabold">{pct}%</div><div className="mt-1 text-sm opacity-80">{tr(label)}</div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

/** A what-if calculator. The visitor types their own assumptions; nothing here is a forecast. */
export function ShareCalculator({ share, defaults = { revenue: 1200000, expenses: 450000 } }) {
  const t = useT();
  const [revenue, setRevenue] = useState(defaults.revenue);
  const [expenses, setExpenses] = useState(defaults.expenses);
  const net = revenue - expenses;
  const inv = Math.max(net, 0) * (share.investorPct / 100);
  const op = Math.max(net, 0) * (share.operatorPct / 100);
  const Row = ({ label, value, set, max }) => (
    <label className="block">
      <span className="flex items-baseline justify-between"><span className="text-sm font-semibold text-ink/75">{label}</span><span className="font-display text-xl font-bold tabular-nums text-forest-950">{inr(value, { short: false })}</span></span>
      <input type="range" min={0} max={max} step={10000} value={value} onChange={(e) => set(Number(e.target.value))} className="mt-2 w-full" />
    </label>
  );
  return (
    <div className="card p-6 sm:p-8">
      <h3 className="text-2xl font-bold text-forest-950">{t('Try the sharing formula')}</h3>
      <p className="mt-1 text-sm text-ink/60">{t('Move the sliders to see how a season’s revenue and expenses would be divided under this project’s {ratio} agreement.', { ratio: `${share.investorPct}:${share.operatorPct}` })}</p>
      <div className="mt-6 grid gap-6">
        <Row label={t('Season revenue (your assumption)')} value={revenue} set={setRevenue} max={5000000} />
        <Row label={t('Eligible expenses (your assumption)')} value={expenses} set={setExpenses} max={5000000} />
      </div>
      <div className="mt-6 rounded-2xl bg-paper p-5">
        <div className="flex items-baseline justify-between"><span className="text-sm font-semibold text-ink/70">{t('Net profit')}</span><motion.span key={net} initial={{ scale: 1.15 }} animate={{ scale: 1 }} className={`font-display text-2xl font-extrabold tabular-nums ${net < 0 ? 'text-clay' : 'text-forest-950'}`}>{net < 0 ? '−' : ''}{inr(Math.abs(net), { short: false })}</motion.span></div>
        <div className="mt-4 flex h-4 overflow-hidden rounded-full bg-forest-900/10">
          <motion.div className="bg-forest-700" animate={{ width: net > 0 ? `${share.investorPct}%` : '0%' }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
          <motion.div className="bg-leaf" animate={{ width: net > 0 ? `${share.operatorPct}%` : '0%' }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
          <div><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-forest-700" />{t(share.investorLabel)}<div className="font-display text-lg font-bold tabular-nums">{inr(inv, { short: false })}</div></div>
          <div><span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-leaf" />{t(share.operatorLabel)}<div className="font-display text-lg font-bold tabular-nums">{inr(op, { short: false })}</div></div>
        </div>
        {net < 0 && <p className="mt-3 text-sm font-medium text-clay">{t('Expenses are higher than revenue, so there is no profit to share this season. The shortfall is handled as written in the agreement’s loss-sharing clause.')}</p>}
      </div>
      <p className="mt-4 flex gap-2 text-xs leading-relaxed text-ink/55"><Info size={14} className="mt-0.5 shrink-0" />{t('This is an arithmetic illustration using numbers you enter. It is not a projection, estimate or promise of returns. Actual figures come from verified project records and the signed agreement.')}</p>
    </div>
  );
}
