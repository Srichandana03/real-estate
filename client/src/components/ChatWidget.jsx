import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, Loader2, MessageSquareText, Send, UserRound, X } from 'lucide-react';
import { api } from '../lib/api';
import { useApp } from '../lib/store';
import { leadSource, track } from '../lib/util';
import { useI18n, useT } from '../i18n';
import { useCaptcha } from './LeadForm';

// Local assistant: answers only from published listings and the site's own FAQ (server/phase2b.js).
// When it has no answer it offers to pass the conversation to the team as an enquiry.
function Handoff({ transcript, onDone }) {
  const { user } = useApp();
  const t = useT();
  const cap = useCaptcha();
  const [v, setV] = useState({ name: user?.name || '', phone: user?.phone || '', email: user?.email || '', consent: false });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (!v.consent) return setErr(t('Please tick the consent box so we can contact you.'));
    setBusy(true);
    try {
      const r = await api('/leads', { method: 'POST', body: { ...v, ...cap.fields, type: 'contact', source: leadSource(), itemTitle: 'Chatbot question', message: `Passed on from the website assistant:\n${transcript}`.slice(0, 1000) } });
      track('enquiry', { kind: 'chatbot' });
      onDone(r.id);
    } catch (x) { setErr(x.message); cap.refresh(); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="grid gap-2 rounded-2xl bg-white p-3 text-sm shadow-soft" data-testid="chat-handoff">
      <b className="text-forest-950">{t('chat.handoffTitle')}</b>
      <input className="field !py-2" required minLength={2} placeholder={t('Your name')} aria-label={t('Your name')} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
      <input className="field !py-2" required type="tel" pattern="\+?[0-9][0-9\s\-]{8,15}" placeholder={t('Mobile number')} aria-label={t('Mobile number')} value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
      <input className="field !py-2" type="email" placeholder={t('Email (optional)')} aria-label={t('Email (optional)')} value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
      {cap.node}
      <label className="flex items-start gap-2 text-xs text-ink/70"><input type="checkbox" className="mt-0.5" checked={v.consent} onChange={(e) => setV({ ...v, consent: e.target.checked })} />{t('I agree to be contacted about this question, as described in the privacy policy.')}</label>
      {err && <p role="alert" className="text-xs font-medium text-clay">{err}</p>}
      <button className="btn-gold !py-2 text-sm" disabled={busy}>{busy && <Loader2 size={15} className="animate-spin" />}{t('chat.handoffSend')}</button>
    </form>
  );
}

export default function ChatWidget() {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  // the greeting is rendered from the dictionary, so it follows a language change
  const [msgs, setMsgs] = useState(() => [{ from: 'bot', greet: true }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [handoff, setHandoff] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs, handoff, open]);
  const ask = async (q) => {
    const message = (q ?? text).trim();
    if (!message || busy) return;
    setText(''); setBusy(true);
    setMsgs((m) => [...m, { from: 'you', text: message }]);
    try {
      const r = await api('/chat', { method: 'POST', body: { message, lang } });
      setMsgs((m) => [...m, { from: 'bot', text: r.reply, items: r.items, link: r.link, linkLabel: r.linkLabel, faq: r.source?.type === 'faq' ? r.source.question : '', handoff: r.handoff, suggestions: r.suggestions }]);
    } catch (e) { setMsgs((m) => [...m, { from: 'bot', text: e.message, handoff: true }]); } finally { setBusy(false); }
  };
  const transcript = msgs.filter((m) => m.from === 'you' || m.handoff).slice(-8).map((m) => `${m.from === 'you' ? 'Visitor' : 'Assistant'}: ${m.text}`).join('\n');
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label={t('chat.open')} data-testid="chat-open" className={`fixed bottom-24 right-4 z-40 flex items-center gap-2 rounded-full bg-forest-900 px-4 py-3 text-sm font-semibold text-white shadow-lift transition hover:bg-forest-700 lg:bottom-28 lg:right-6 ${open ? 'hidden' : ''}`}><MessageSquareText size={18} /><span className="hidden sm:inline">{t('chat.open')}</span></button>
      <AnimatePresence>
        {open && (
          <motion.div role="dialog" aria-label={t('chat.title')} data-testid="chat-panel" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }}
            className="fixed inset-x-2 bottom-20 z-[60] flex max-h-[75vh] flex-col overflow-hidden rounded-3xl bg-paper shadow-lift sm:inset-x-auto sm:right-6 sm:w-96 lg:bottom-6">
            <div className="flex items-center justify-between bg-forest-900 px-4 py-3 text-white"><div><div className="font-display text-lg font-bold">{t('chat.title')}</div><div className="text-xs text-white/60">{t('chat.subtitle')}</div></div><button onClick={() => setOpen(false)} aria-label={t('chat.close')} className="rounded-full bg-white/10 p-2"><X size={16} /></button></div>
            <div className="flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite">
              {msgs.map((m, i) => (
                <div key={i} className={`flex gap-2 ${m.from === 'you' ? 'justify-end' : ''}`} data-testid={m.from === 'bot' ? 'chat-bot' : 'chat-you'}>
                  {m.from === 'bot' && <Bot size={18} className="mt-1 shrink-0 text-forest-700" />}
                  <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.from === 'you' ? 'bg-forest-900 text-white' : 'bg-white shadow-soft'}`}>
                    {m.faq && <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-forest-700">{t('chat.source')}: {m.faq}</div>}
                    <p>{m.greet ? t('chat.hello') : m.text}</p>
                    {m.items?.length > 0 && <ul className="mt-2 space-y-1.5">{m.items.map((it) => <li key={it.id}><Link to={it.url} onClick={() => setOpen(false)} className="block rounded-xl bg-paper px-2.5 py-1.5 hover:bg-paper-dark" data-testid="chat-item"><b className="block text-forest-950">{it.title}</b><span className="text-xs text-ink/60">{it.sub}</span></Link></li>)}</ul>}
                    {m.link && <Link to={m.link} onClick={() => setOpen(false)} className="mt-2 inline-block text-xs font-semibold text-forest-700 underline">{m.linkLabel || (m.items?.length ? t('chat.seeAll') : t('Open page'))}</Link>}
                    {(m.greet ? [t('chat.s1'), t('chat.s2'), t('chat.s3')] : m.suggestions) && <div className="mt-2 flex flex-wrap gap-1.5">{(m.greet ? [t('chat.s1'), t('chat.s2'), t('chat.s3')] : m.suggestions).map((s) => <button key={s} onClick={() => ask(s)} className="rounded-full border border-forest-900/15 px-2.5 py-1 text-xs hover:border-forest-900">{s}</button>)}</div>}
                    {m.handoff && !handoff && i === msgs.length - 1 && <button onClick={() => setHandoff(true)} className="btn-dark mt-2 !py-1.5 text-xs" data-testid="chat-handoff-open"><UserRound size={14} />{t('chat.handoff')}</button>}
                  </div>
                </div>
              ))}
              {busy && <Loader2 size={18} className="animate-spin text-forest-700" />}
              {handoff && <Handoff transcript={transcript} onDone={(id) => { setHandoff(false); setMsgs((m) => [...m, { from: 'bot', text: t('chat.handoffDone', { id }) }]); }} />}
              <div ref={end} />
            </div>
            <form onSubmit={(e) => { e.preventDefault(); ask(); }} className="flex gap-2 border-t border-forest-900/10 p-3">
              <input className="field !py-2 text-sm" aria-label={t('chat.placeholder')} placeholder={t('chat.placeholder')} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
              <button className="btn-gold !px-3 !py-2" aria-label={t('chat.send')} disabled={busy}><Send size={16} /></button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
