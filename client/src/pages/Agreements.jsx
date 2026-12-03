import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { CreditCard, Download, FileSignature, FlaskConical, Loader2 } from 'lucide-react';
import { api, getToken, tr } from '../lib/api';
import { useApp } from '../lib/store';
import { fmtDate } from '../lib/util';
import { Empty, Loading, PageHero, useSeo } from '../components/ui';
import { rupees } from './Investor';
import { useI18n, useT } from '../i18n';

export function SandboxBanner({ what = 'agreements and payments' }) {
  const t = useT();
  return (
    <p className="flex items-start gap-2 rounded-2xl border border-marigold/50 bg-marigold-soft px-4 py-3 text-sm text-forest-950" data-testid="sandbox-banner"><FlaskConical size={18} className="mt-0.5 shrink-0" />{t(what === 'agreements' ? 'Test mode: agreements here are a sandbox. Accepting does not create a legally signed agreement.' : 'Test mode: agreements and payments here are a sandbox. Accepting does not create a legally signed agreement and paying does not move any money.')}</p>
  );
}
export async function downloadFile(url, name) {
  const r = await fetch(url, { headers: { Authorization: `Bearer ${getToken()}` } });
  if (!r.ok) throw new Error(tr('Download failed'));
  const u = URL.createObjectURL(await r.blob());
  Object.assign(document.createElement('a'), { href: u, download: name }).click();
  URL.revokeObjectURL(u);
}
const tone = (s) => (/countersigned|paid|accepted/.test(s) ? 'bg-forest-700 text-white' : /declined|voided|failed|cancelled/.test(s) ? 'bg-clay text-white' : 'bg-marigold-soft');

// Shown when a list could not be loaded, so a failure is never mistaken for "nothing here".
function LoadError({ message, retry, testid }) {
  const t = useT();
  return (
    <div role="alert" data-testid={testid} className="mt-3 rounded-xl bg-clay/10 px-4 py-3 text-sm text-clay">
      <p className="font-semibold">{t('This list could not be loaded.')}</p>
      <p className="mt-0.5">{message}</p>
      <div className="mt-2 flex flex-wrap gap-3"><button type="button" onClick={retry} className="font-semibold underline">{t('Try again')}</button>{/sign in/i.test(message) && <Link to="/login" className="font-semibold underline">{t('Sign in')}</Link>}</div>
    </div>
  );
}

export function MyAgreements() {
  const t = useT();
  useSeo('Agreements and payments', '');
  const { user, authReady, toast } = useApp();
  const nav = useNavigate();
  const [ag, setAg] = useState(null);
  const [pay, setPay] = useState(null);
  const [agErr, setAgErr] = useState('');
  const [payErr, setPayErr] = useState('');
  const load = useCallback(() => {
    setAgErr(''); setPayErr('');
    api('/my/agreements').then((d) => setAg(d.items)).catch((e) => { setAg(null); setAgErr(e.message); });
    api('/my/payments').then((d) => setPay(d.items)).catch((e) => { setPay(null); setPayErr(e.message); });
  }, []);
  useEffect(() => { if (user) load(); }, [user, load]);
  if (!authReady) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  const checkout = async (id) => { try { const d = await api(`/my/payments/${id}/checkout`, { method: 'POST' }); nav(d.url); } catch (e) { toast(e.message, 'warn'); } };
  return (
    <>
      <PageHero title={t('Agreements and payments')} text={t('Agreements to review and payment requests from our team.')} image="/img/p23.webp" crumbs={[{ name: t('nav.account'), to: '/account' }, { name: t('Agreements and payments') }]} />
      <section className="wrap grid gap-6 py-12 lg:grid-cols-2">
        <div className="lg:col-span-2"><SandboxBanner /></div>
        <div className="card p-6" data-testid="my-agreements">
          <h2 className="flex items-center gap-2 text-2xl font-bold text-forest-950"><FileSignature />{t('Agreements')}</h2>
          {agErr ? <LoadError message={agErr} retry={load} testid="agreements-error" /> : !ag ? <div className="skeleton mt-4 h-20" /> : !ag.length ? <p className="mt-3 text-ink/55">{t('No agreements yet.')}</p> : (
            <ul className="mt-4 divide-y divide-forest-900/10">{ag.map((a) => <li key={a.id} className="flex items-center justify-between gap-3 py-3"><Link to={`/account/agreements/${a.id}`} className="min-w-0 font-semibold hover:text-forest-600">{a.title}<span className="block text-xs font-normal text-ink/55">{a.id} · {t('sent {date}', { date: a.sentAt ? fmtDate(a.sentAt) : '—' })}</span></Link><span className={`chip shrink-0 ${tone(a.status)}`}>{t(a.status)}</span></li>)}</ul>
          )}
        </div>
        <div className="card p-6" data-testid="my-payments">
          <h2 className="flex items-center gap-2 text-2xl font-bold text-forest-950"><CreditCard />{t('Payments')}</h2>
          {payErr ? <LoadError message={payErr} retry={load} testid="payments-error" /> : !pay ? <div className="skeleton mt-4 h-20" /> : !pay.length ? <p className="mt-3 text-ink/55">{t('No payment requests.')}</p> : (
            <ul className="mt-4 divide-y divide-forest-900/10">{pay.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3" data-payment-id={p.id}>
                <div className="min-w-0"><b>{p.purpose}</b><span className="block text-sm text-ink/60">{rupees(p.amountPaise)} · {p.id}{p.dueDate ? ` · ${t('due {date}', { date: fmtDate(p.dueDate) })}` : ''}{p.receiptNo ? ` · ${t('receipt {no}', { no: p.receiptNo })}` : ''}</span>{p.status === 'failed' && <span className="block text-xs text-clay">{p.failureReason}</span>}</div>
                <div className="flex items-center gap-2"><span className={`chip ${tone(p.status)}`}>{t(p.status)}</span>
                  {['created', 'failed'].includes(p.status) && <button className="btn-gold !px-3 !py-1.5 text-sm" onClick={() => checkout(p.id)}>{t('Pay (test)')}</button>}
                  {p.status === 'paid' && <button className="btn-line !px-3 !py-1.5 text-sm" onClick={() => downloadFile(`/api/payments/${p.id}/receipt`, `${p.receiptNo}.pdf`).catch((e) => toast(e.message, 'warn'))}><Download size={14} />{t('Receipt')}</button>}
                </div>
              </li>
            ))}</ul>
          )}
        </div>
      </section>
    </>
  );
}

export function AgreementView() {
  const { t, lang } = useI18n();
  const { id } = useParams();
  const { user, authReady, toast } = useApp();
  const [a, setA] = useState(null);
  const [err, setErr] = useState('');
  const [v, setV] = useState({ typedName: '', agree: false, reason: '' });
  const [busy, setBusy] = useState(false);
  useSeo(a ? a.title : t('Agreement'), '');
  const load = useCallback(() => api(`/my/agreements/${encodeURIComponent(id)}`).then((d) => setA(d.item)).catch((e) => setErr(e.message)), [id]);
  useEffect(() => { if (user) load(); }, [user, load]);
  if (!authReady) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (err) return <div className="wrap pb-24 pt-36"><Empty title={t('Not available')} text={err} action={<Link to="/account/agreements" className="btn-dark">{t('Agreements')}</Link>} /></div>;
  if (!a) return <Loading />;
  const act = async (path, body, msg) => { setBusy(true); try { const d = await api(`/my/agreements/${a.id}/${path}`, { method: 'POST', body }); setA(d.item); toast(msg); } catch (e) { toast(e.message, 'warn'); } finally { setBusy(false); } };
  return (
    <>
      <PageHero title={a.title} text={`${a.id} · ${t(`${a.kind} agreement`)}`} image="/img/p23.webp" crumbs={[{ name: t('nav.account'), to: '/account' }, { name: t('Agreements'), to: '/account/agreements' }, { name: a.id }]} />
      <section className="wrap grid gap-6 py-12 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-4">
          {a.mode === 'sandbox' && <SandboxBanner what="agreements" />}
          <article className="card whitespace-pre-wrap p-6 leading-relaxed sm:p-8" data-testid="agreement-body">{a.body}</article>
          <p className="break-all text-xs text-ink/45">Document fingerprint (SHA-256): {a.bodyHash}</p>
        </div>
        <aside className="space-y-4">
          <div className="card p-6">
            <div className="flex items-center justify-between"><h2 className="text-xl font-bold">{t('Status')}</h2><span className={`chip ${tone(a.status)}`} data-testid="agreement-status" data-status={a.status}>{t(a.status)}</span></div>
            <ul className="mt-3 space-y-1 text-sm text-ink/65">{a.events.map((e, i) => <li key={i}>{t(e.type)} · {new Date(e.at).toLocaleString({ hi: 'hi-IN', te: 'te-IN' }[lang] || 'en-IN')}</li>)}</ul>
            <button className="btn-line mt-4 w-full !py-2 text-sm" onClick={() => downloadFile(`/api/agreements/${a.id}/pdf`, `${a.id}.pdf`).catch((e) => toast(e.message, 'warn'))}><Download size={15} />{t('Download PDF')}</button>
          </div>
          {a.status === 'sent' && (
            <form className="card grid gap-3 p-6" data-testid="accept-form" onSubmit={(e) => { e.preventDefault(); act('accept', { typedName: v.typedName, agree: v.agree, hash: a.bodyHash }, 'Agreement accepted (test)'); }}>
              <h2 className="text-xl font-bold">{t('Accept')}</h2>
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={v.agree} onChange={(e) => setV({ ...v, agree: e.target.checked })} />{t('I have read the whole agreement and accept it.')}</label>
              <label className="text-sm">{t('Type your full name ({name})', { name: a.partyName })}<input className="field" aria-label={t('Type your full name')} value={v.typedName} onChange={(e) => setV({ ...v, typedName: e.target.value })} /></label>
              <button className="btn-gold" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />}Accept agreement</button>
              <details className="text-sm"><summary className="cursor-pointer text-clay">{t('Decline instead')}</summary>
                <textarea className="field mt-2" aria-label={t('Reason for declining')} placeholder={t('Reason (optional)')} value={v.reason} onChange={(e) => setV({ ...v, reason: e.target.value })} />
                <button type="button" className="btn mt-2 !py-2 text-sm text-clay hover:bg-clay/10" onClick={() => window.confirm('Decline this agreement?') && act('decline', { reason: v.reason }, 'Agreement declined')}>{t('Decline')}</button>
              </details>
            </form>
          )}
        </aside>
      </section>
    </>
  );
}

export function SandboxCheckout() {
  const t = useT();
  const { sid } = useParams();
  const { user, authReady } = useApp();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  useSeo('Test checkout', '');
  useEffect(() => { if (user) api(`/payments/sandbox/${sid}`).then(setD).catch((e) => setErr(e.message)); }, [user, sid]);
  if (!authReady) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  const complete = async (outcome) => { setBusy(true); try { const r = await api(`/payments/sandbox/${sid}/complete`, { method: 'POST', body: { outcome } }); setRes(r.item); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  return (
    <section className="grid min-h-screen place-items-center bg-forest-950 px-4 pb-16 pt-28">
      <div className="w-full max-w-md rounded-3xl bg-paper p-7 sm:p-10" data-testid="sandbox-checkout">
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-clay/10 px-3 py-2 text-sm font-semibold text-clay"><FlaskConical size={16} />{t('SANDBOX CHECKOUT — no real payment')}</div>
        {err ? <p role="alert" className="text-clay">{err}</p> : !d ? <Loading /> : res ? (
          <div data-testid="checkout-result"><h1 className="text-2xl font-extrabold text-forest-950">{res.status === 'paid' ? t('Test payment successful') : t('Test payment failed')}</h1>{res.receiptNo && <p className="mt-2">{t('Receipt {no}', { no: res.receiptNo })}</p>}<Link to="/account/agreements" className="btn-dark mt-6 w-full">{t('Back to my payments')}</Link></div>
        ) : (
          <>
            <h1 className="text-2xl font-extrabold text-forest-950">{d.payment.purpose}</h1>
            <p className="mt-1 text-3xl font-bold tabular-nums">{rupees(d.payment.amountPaise)}</p>
            <p className="mt-3 text-sm text-ink/60">{t('This page stands in for a payment gateway so the flow can be tested. Choose an outcome:')}</p>
            <div className="mt-6 grid gap-2"><button className="btn-gold" disabled={busy} onClick={() => complete('success')}>{t('Simulate successful payment')}</button><button className="btn-line" disabled={busy} onClick={() => complete('fail')}>{t('Simulate failed payment')}</button></div>
          </>
        )}
      </div>
    </section>
  );
}
