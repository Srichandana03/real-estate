import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, getToken, setToken, tr } from './api';
import { forgetViews } from './recent';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };
const drop = (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } };
const G_SAVED = 'tv_saved', G_COMPARE = 'tv_compare';
const MAX_COMPARE = 3;

/*
 * Saved properties and the compare list.
 * - Guests: kept in this browser (localStorage).
 * - Signed in: kept on the account. At sign-in, whatever the browser held as a guest is merged into
 *   the account (no duplicates, compare capped at three) and then removed from the browser.
 *   Account lists are never written to localStorage, and they are cleared from the screen at
 *   sign-out, so the next person on a shared device does not see them.
 */
export function AppProvider({ children }) {
  const [config, setConfig] = useState(null);
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(!getToken());
  const [saved, setSaved] = useState(() => (getToken() ? [] : read(G_SAVED, [])));
  const [compare, setCompare] = useState(() => (getToken() ? [] : read(G_COMPARE, [])));
  const [listsFor, setListsFor] = useState(''); // id of the account whose lists are loaded ('' = guest)
  const [modal, setModal] = useState(null); // { kind: 'enquiry' | 'visit' | 'brochure', item, type }
  const [toasts, setToasts] = useState([]);
  const [pageItem, setPageItem] = useState(null); // the listing currently on screen, used by the mobile action bar
  const lists = useRef({ saved, compare });
  lists.current = { saved, compare };
  const seq = useRef(0);

  const toast = useCallback((text, tone = 'ok') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, text: tr(text), tone }]); // translated if the dictionary knows the message
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  useEffect(() => { api('/config').then(setConfig).catch(() => setConfig({ settings: { siteName: 'TerraVana', phone: '', whatsapp: '', email: '' }, amenities: [], cities: [], areas: [], counts: {}, analytics: {}, projectCategories: [] })); }, []);
  useEffect(() => {
    if (!getToken()) return;
    api('/auth/me').then((d) => setUser(d.user)).catch(() => { setToken(''); setSaved(read(G_SAVED, [])); setCompare(read(G_COMPARE, [])); }).finally(() => setAuthReady(true));
  }, []);

  // Guest lists live in the browser; account lists do not.
  useEffect(() => { if (authReady && !user) { write(G_SAVED, saved); write(G_COMPARE, compare); } }, [saved, compare, user, authReady]);

  // On sign-in (or reload while signed in): merge this browser's guest lists into the account.
  const uid = user && !user.mustChangePassword ? user.id : '';
  useEffect(() => {
    if (!uid) return undefined;
    let on = true;
    const guest = { saved: read(G_SAVED, []), compare: read(G_COMPARE, []) };
    api('/my/lists/merge', { method: 'POST', body: guest }).then((d) => {
      if (!on) return;
      drop(G_SAVED); drop(G_COMPARE);
      setSaved(d.saved); setCompare(d.compare); setListsFor(uid);
      const n = d.added.saved + d.added.compare;
      if (d.dropped.length) toast(`Your compare list holds ${MAX_COMPARE} listings, so ${d.dropped.length} from this browser ${d.dropped.length === 1 ? 'was' : 'were'} not added.`, 'warn');
      else if (n && (guest.saved.length || guest.compare.length)) toast('Listings you picked before signing in were added to your account.');
    }).catch(() => { if (on) toast('Could not load your saved listings. They will appear when the connection is back.', 'warn'); });
    return () => { on = false; };
  }, [uid, toast]);

  // Send a change to the account. Later answers win; on failure, reload what the account really holds.
  const push = useCallback((body) => {
    const n = ++seq.current;
    api('/my/lists', { method: 'PUT', body }).then((d) => {
      if (n === seq.current) { setSaved(d.saved); setCompare(d.compare); }
    }).catch((e) => {
      toast(`Not saved to your account: ${e.message}`, 'warn');
      api('/my/lists').then((d) => { setSaved(d.saved); setCompare(d.compare); }).catch(() => {});
    });
  }, [toast]);
  const synced = !!uid && listsFor === uid;

  const value = useMemo(() => ({
    config, settings: config?.settings || {}, user, authReady, saved, compare, modal, toasts, toast, pageItem, setPageItem,
    listsOnAccount: synced,
    openModal: setModal, closeModal: () => setModal(null),
    login: (token, u) => { setToken(token); setUser(u); },
    logout: () => { setToken(''); setUser(null); setListsFor(''); setSaved([]); setCompare([]); forgetViews(); },
    toggleSaved: (id) => {
      const cur = lists.current.saved, has = cur.includes(id);
      const next = has ? cur.filter((x) => x !== id) : [...cur, id];
      setSaved(next); toast(has ? 'Removed from saved' : synced ? 'Saved to your account' : 'Saved');
      if (synced) push({ saved: next });
    },
    toggleCompare: (id) => {
      const cur = lists.current.compare;
      let next;
      if (cur.includes(id)) next = cur.filter((x) => x !== id);
      else if (cur.length >= MAX_COMPARE) { toast(`You can compare up to ${MAX_COMPARE} listings. Remove one first.`, 'warn'); return; }
      else next = [...cur, id];
      setCompare(next);
      if (synced) push({ compare: next });
    },
    clearCompare: () => { setCompare([]); if (synced) push({ compare: [] }); },
  }), [config, user, authReady, saved, compare, modal, toasts, toast, pageItem, synced, push]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
