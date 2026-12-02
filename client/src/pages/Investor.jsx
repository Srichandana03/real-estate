import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { CalendarDays, CheckCircle2, Circle, Clock, Info, Sprout } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { fmtDate, inr } from '../lib/util';
import { Empty, Loading, PageHero, useSeo } from '../components/ui';
import { useT } from '../i18n';

// Exact rupees from paise: two decimals whenever there are paise (₹1,50,000.50, not ₹1,50,000.5).
export const rupees = (paise) => { const v = (paise || 0) / 100; return `₹${v.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`; };

// Indian financial years run 1 April – 31 March.
export function fyRange(offset = 0) {
  const d = new Date(); const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  const s = y + offset;
  return { from: `${s}-04-01`, to: `${s + 1}-03-31`, label: `FY ${s}–${String(s + 1).slice(2)}` };
}
export function PeriodPicker({ value, onChange }) {
  const t = useT();
  const presets = [{ from: '', to: '', label: 'All time' }, fyRange(0), fyRange(-1)];
  return (
    <div className="flex flex-wrap items-end gap-2" data-testid="period-picker">
      {presets.map((p) => <button type="button" key={p.label} data-preset={p.from || 'all'} aria-pressed={value.from === p.from && value.to === p.to} onClick={() => onChange({ from: p.from, to: p.to })} className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold ${value.from === p.from && value.to === p.to ? 'border-forest-900 bg-forest-900 text-white' : 'border-forest-900/15 bg-white'}`}>{p.label === 'All time' ? t('All time') : p.label}</button>)}
      <label className="text-xs text-ink/55">{t('From')}<input type="date" aria-label={t('Period from')} className="field !w-40 !py-1.5" value={value.from} onChange={(e) => onChange({ ...value, from: e.target.value })} /></label>
      <label className="text-xs text-ink/55">{t('To')}<input type="date" aria-label={t('Period to')} className="field !w-40 !py-1.5" value={value.to} onChange={(e) => onChange({ ...value, to: e.target.value })} /></label>
    </div>
  );
}

// Profit and loss for a period, from recorded ledger entries.
export function PnlCard({ pnl, title }) {
  const t = useT();
  title = title || t('Profit and loss from the project ledger');
  const rows = [['Revenue', pnl.revenue], ['Less eligible expenses', -pnl.eligibleExpenses], ['Net result', pnl.net]];
  return (
    <div className="rounded-3xl bg-white p-6 shadow-soft" data-testid="pnl">
      <h3 className="font-display text-xl font-bold text-forest-950">{title}</h3>
      <p className="text-sm text-ink/55">{pnl.period.from || pnl.period.to ? `${pnl.period.from ? fmtDate(pnl.period.from) : t('Start')} – ${pnl.period.to ? fmtDate(pnl.period.to) : t('today')}` : t('All recorded entries')} · {t(pnl.entries === 1 ? '{n} entry' : '{n} entries', { n: pnl.entries })}</p>
      {pnl.entries === 0 ? <p className="mt-4 rounded-xl bg-paper px-4 py-3 text-sm text-ink/65">{t('No income or expenses have been recorded for this period yet.')}</p> : (<>
        <table className="mt-4 w-full text-sm tabular-nums"><tbody>
          {rows.map(([k, v]) => <tr key={k} className={`border-t border-forest-900/10 ${k === 'Net result' ? 'font-bold' : ''}`}><td className="py-2.5">{t(k)}</td><td data-testid={`pnl-${k.split(' ')[0].toLowerCase()}`} className={`py-2.5 text-right ${v < 0 ? 'text-clay' : ''}`}>{v < 0 ? '−' : ''}{rupees(Math.abs(v))}</td></tr>)}
          {pnl.result === 'profit' && <>
            <tr className="border-t border-forest-900/10"><td className="py-2.5">{t(pnl.share.investorLabel || 'Investor')} — {pnl.share.investorPct}%</td><td data-testid="pnl-investor-share" className="py-2.5 text-right">{rupees(pnl.share.investorShare)}</td></tr>
            <tr className="border-t border-forest-900/10"><td className="py-2.5">{t(pnl.share.operatorLabel || 'Operator')} — {pnl.share.operatorPct}%</td><td data-testid="pnl-operator-share" className="py-2.5 text-right">{rupees(pnl.share.operatorShare)}</td></tr>
          </>}
        </tbody></table>
        {pnl.otherExpenses > 0 && <p className="mt-2 text-xs text-ink/55">Also recorded: {rupees(pnl.otherExpenses)} of expenses marked as not eligible under the agreement. They are not deducted before the profit split.</p>}
        {pnl.result === 'loss' && <p className="mt-3 flex gap-2 rounded-xl bg-clay/10 px-4 py-3 text-sm text-clay"><Info size={16} className="mt-0.5 shrink-0" />No profit to share for this period. {pnl.lossNote}</p>}
        {pnl.byMonth.length > 1 && (
          <details className="mt-4 text-sm"><summary className="cursor-pointer font-semibold text-forest-700">{t('Month by month')}</summary>
            <table className="mt-2 w-full tabular-nums"><thead className="text-left text-ink/50"><tr><th className="py-1 font-medium">{t('Month')}</th><th className="text-right font-medium">{t('Revenue')}</th><th className="text-right font-medium">{t('Eligible expenses')}</th><th className="text-right font-medium">{t('Net')}</th></tr></thead>
              <tbody>{pnl.byMonth.map((m) => <tr key={m.month} className="border-t border-forest-900/10"><td className="py-1.5">{m.month}</td><td className="text-right">{rupees(m.revenue)}</td><td className="text-right">{rupees(m.eligibleExpenses)}</td><td className={`text-right ${m.net < 0 ? 'text-clay' : ''}`}>{m.net < 0 ? '−' : ''}{rupees(Math.abs(m.net))}</td></tr>)}</tbody></table>
          </details>
        )}
      </>)}
      <p className="mt-4 text-xs text-ink/50">{t('Calculated from verified ledger entries as revenue minus eligible expenses, split in the ratio of the project agreement. This is a record of results, not a forecast or a promise of returns.')}</p>
    </div>
  );
}

export function SummaryFigures({ s }) {
  const t = useT();
  return (
    <div className="rounded-3xl border border-dashed border-forest-900/20 bg-white/60 p-6" data-testid="summary-figures">
      <h3 className="font-display text-lg font-bold text-forest-950">{t('Summary figures')}</h3>
      <p className="text-xs text-ink/55">{t('Entered by the project team before the ledger was used. Shown as recorded; they are not calculated from ledger entries.')}</p>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">{[['Total project investment', inr(s.totalInvestment, { short: false })], ['Revenue to date', inr(s.revenue, { short: false })], ['Expenses to date', inr(s.expenses, { short: false })], ['Progress', `${s.progress}%`]].map(([k, v]) => <div key={k}><dt className="text-ink/50">{t(k)}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>)}</dl>
    </div>
  );
}

export function MyInvestments() {
  const t = useT();
  useSeo('My investments', '');
  const { user, authReady } = useApp();
  const [items, setItems] = useState(null);
  useEffect(() => { if (user) api('/my/investments').then((d) => setItems(d.items)).catch(() => setItems([])); }, [user]);
  if (!authReady) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <>
      <PageHero title={t('My investments')} text={t('Plantation projects you participate in: progress updates and results from the project records. Read-only.')} image="/img/p41.webp" crumbs={[{ name: t('nav.account'), to: '/account' }, { name: t('My investments') }]} />
      <section className="wrap py-12">
        {!items ? <Loading /> : items.length === 0 ? <Empty title={t('No projects linked yet')} text={t('When our team links your account to a plantation project, it appears here.')} action={<Link to="/plantation" className="btn-dark">{t('See plantation projects')}</Link>} /> : (
          <div className="grid gap-6 sm:grid-cols-2">
            {items.map((p) => (
              <Link key={p.plantationId} to={`/account/investments/${p.plantationId}`} className="card group p-6 transition hover:-translate-y-0.5" data-testid="investment-card">
                <div className="flex items-center gap-2 text-sm text-ink/55"><Sprout size={16} className="text-forest-700" />{t(p.plantationType)} · {p.city}, {p.state}</div>
                <h2 className="mt-2 font-display text-2xl font-bold text-forest-950 group-hover:text-forest-700">{p.name}</h2>
                <p className="mt-1 text-sm text-ink/60">{t(p.stage)} · {t('profit share')} {p.share.investorPct}:{p.share.operatorPct}</p>
                {(p.amountPaise > 0 || p.units) && <p className="mt-3 text-sm">{t('Your participation:')} <b>{p.amountPaise ? rupees(p.amountPaise) : ''}{p.amountPaise && p.units ? ' · ' : ''}{p.units}</b>{p.since ? ` ${t('since {date}', { date: fmtDate(p.since) })}` : ''}</p>}
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-paper"><div className="h-full rounded-full bg-forest-700" style={{ width: `${p.progress}%` }} /></div>
                <p className="mt-1 text-xs text-ink/50">{t('{n}% of project duration', { n: p.progress })}</p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

const MS_ICON = { done: CheckCircle2, 'in progress': Clock, planned: Circle };
export function InvestmentDetail() {
  const t = useT();
  const { id } = useParams();
  const { user, authReady } = useApp();
  const [per, setPer] = useState({ from: '', to: '' });
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useSeo(d ? `${d.project.name} — ${t('My investment')}` : t('My investment'), '');
  useEffect(() => {
    if (!user) return;
    const q = new URLSearchParams(Object.entries(per).filter(([, v]) => v)).toString();
    api(`/my/investments/${encodeURIComponent(id)}${q ? `?${q}` : ''}`).then((x) => { setD(x); setErr(''); }).catch((e) => setErr(e.status === 404 ? 'This project is not linked to your account.' : e.message));
  }, [user, id, per]);
  if (!authReady) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (err) return <div className="wrap pb-24 pt-36"><Empty title={t('Not available')} text={err} action={<Link to="/account/investments" className="btn-dark">{t('My investments')}</Link>} /></div>;
  if (!d) return <Loading />;
  const p = d.project;
  return (
    <>
      <PageHero title={p.name} text={`${t(p.plantationType)} · ${p.areaName}, ${p.city}, ${p.state} · ${t(p.stage)}`} image="/img/p41.webp" crumbs={[{ name: t('nav.account'), to: '/account' }, { name: t('My investments'), to: '/account/investments' }, { name: p.name }]} />
      <section className="wrap grid gap-6 py-12 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-bold text-forest-950">{t('Results')}</h2><PeriodPicker value={per} onChange={setPer} /></div>
          <PnlCard pnl={d.pnl} />
          <SummaryFigures s={d.summary} />
          <div className="rounded-3xl bg-white p-6 shadow-soft" data-testid="milestones">
            <h2 className="font-display text-xl font-bold text-forest-950">{t('Project milestones')}</h2>
            {d.milestones.length === 0 ? <p className="mt-3 text-sm text-ink/60">{t('No milestones have been published yet.')}</p> : (
              <ol className="mt-4 space-y-4 border-l-2 border-forest-900/10 pl-5">
                {d.milestones.map((m) => { const I = MS_ICON[m.status] || Circle; return (
                  <li key={m.id} className="relative"><I size={18} className={`absolute -left-[1.85rem] top-0.5 bg-paper ${m.status === 'done' ? 'text-forest-700' : 'text-ink/40'}`} />
                    <div className="flex flex-wrap items-center gap-2 text-sm text-ink/55"><CalendarDays size={14} />{fmtDate(m.date)}<span className="chip bg-paper">{t(m.status)}</span></div>
                    <div className="font-semibold text-forest-950">{m.title}</div>{m.description && <p className="text-sm text-ink/70">{m.description}</p>}
                  </li>
                ); })}
              </ol>
            )}
          </div>
        </div>
        <aside className="space-y-4">
          <div className="rounded-3xl bg-forest-900 p-6 text-white">
            <h3 className="font-display text-lg font-bold">{t('Your participation')}</h3>
            <p className="mt-2 text-2xl font-extrabold">{d.mine.amountPaise ? rupees(d.mine.amountPaise) : '—'}</p>
            {d.mine.units && <p className="text-white/75">{d.mine.units}</p>}
            {d.mine.since && <p className="text-sm text-white/60">{t('Since {date}', { date: fmtDate(d.mine.since) })}</p>}
            <p className="mt-3 text-xs text-white/60">{t('The profit split above is between the investor side as a whole and the operator. How the investor side is divided among individual investors is set out in your agreement.')}</p>
          </div>
          <div className="rounded-3xl bg-white p-6 text-sm shadow-soft">
            <h3 className="font-display text-lg font-bold text-forest-950">{t('Key terms')}</h3>
            <dl className="mt-3 space-y-3">{[['Profit split', `${p.share.investorPct}% ${p.share.investorLabel || ''} : ${p.share.operatorPct}% ${p.share.operatorLabel || ''}`], ['Net profit', p.terms.netProfitDef], ['Eligible expenses', p.terms.eligibleExpenses], ['Loss sharing', p.terms.lossSharing], ['Payments', p.terms.paymentFrequency], ['Duration', p.duration]].filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-ink/50">{t(k)}</dt><dd>{v}</dd></div>)}</dl>
            <Link to={`/plantation/${p.slug}`} className="mt-4 inline-block font-semibold text-forest-700 underline">{t('Public project page')}</Link>
          </div>
        </aside>
      </section>
    </>
  );
}
