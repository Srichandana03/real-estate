import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Languages } from 'lucide-react';
import { useApp } from '../lib/store';
import en from './en';
import hi from './hi';
import te from './te';
import { setMessageTranslator } from '../lib/api';

/*
 * Translations.
 * - One dictionary per language in this folder (en.js is the source and the fallback).
 * - A language is offered only when the server lists it (SITE_LANGUAGES in .env) AND a dictionary
 *   exists here. To add Hindi, for example: copy en.js to hi.js, translate the values, add it to
 *   DICTIONARIES below, and set SITE_LANGUAGES=en,hi.
 * - "qps" is a pseudo-language for testing only (I18N_PSEUDO=1): every translated string is shown
 *   accented and in brackets, so any text still hard-coded in English stands out.
 * - Missing keys fall back to English, so a partly translated language never shows blanks.
 */
const ACCENT = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', A: 'Á', E: 'É', I: 'Í', O: 'Ó', U: 'Ú', c: 'ç', n: 'ñ', y: 'ý' };
const pseudo = (s) => `⟦${s.replace(/\{[a-z]+\}|./g, (m) => (m.length > 1 ? m : ACCENT[m] || m))}⟧`;
const DICTIONARIES = { en, hi, te };

// Keys are either short ids ('nav.buy') or the English text itself ('Mobile number'). Keys that contain
// {placeholders} also work as patterns, so a server message such as "Please book at least 12 hours
// ahead." is matched by the key "Please book at least {n} hours ahead." and translated with 12 kept.
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const patternCache = {};
function patternsFor(lang) {
  if (patternCache[lang]) return patternCache[lang];
  const dict = DICTIONARIES[lang] || {};
  patternCache[lang] = Object.keys(dict).filter((k) => /\{[a-z]+\}/.test(k) && typeof dict[k] === 'string').map((k) => {
    const names = [...k.matchAll(/\{([a-z]+)\}/g)].map((m) => m[1]);
    const re = new RegExp(`^${k.split(/\{[a-z]+\}/).map(esc).join('(.+?)')}$`, 's');
    return { re, names, out: dict[k] };
  });
  return patternCache[lang];
}
// Translates a whole message that came from the server (or anywhere else) if the dictionary knows it.
export function translateText(lang, text) {
  if (!text || lang === 'en') return text;
  const dict = DICTIONARIES[lang] || {};
  if (typeof dict[text] === 'string') return dict[text];
  for (const p of patternsFor(lang)) { const m = text.match(p.re); if (m) return p.names.reduce((s, n, i) => s.replace(`{${n}}`, translateText(lang, m[i + 1])), p.out); }
  return text;
}
export const LANGUAGE_NAMES = { en: 'English', hi: 'हिन्दी', te: 'తెలుగు', ta: 'தமிழ்', kn: 'ಕನ್ನಡ', mr: 'मराठी', qps: 'Pseudo (test)' };

const Ctx = createContext({ lang: 'en', t: (k) => en[k] || k, languages: ['en'], setLang: () => {} });
export const useI18n = () => useContext(Ctx);
export const useT = () => useContext(Ctx).t;

export function LanguageProvider({ children }) {
  const { config } = useApp();
  const languages = useMemo(() => {
    const listed = (config?.i18n?.languages || ['en']).filter((l) => DICTIONARIES[l]);
    return [...new Set(['en', ...listed, ...(config?.i18n?.pseudo ? ['qps'] : [])])];
  }, [config]);
  const [lang, setLangState] = useState(() => { try { return localStorage.getItem('tv_lang') || 'en'; } catch { return 'en'; } });
  const active = languages.includes(lang) ? lang : 'en';
  useEffect(() => { document.documentElement.lang = active === 'qps' ? 'en-XA' : active; }, [active]);
  const setLang = useCallback((l) => { setLangState(l); try { localStorage.setItem('tv_lang', l); } catch { /* ignore */ } }, []);
  const t = useCallback((key, vars = {}) => {
    const dict = active === 'qps' ? en : DICTIONARIES[active] || {};
    // Untranslated keys are collected in window.__i18nMissing so a test run can list them.
    if (active !== 'en' && active !== 'qps' && dict[key] === undefined && key) (window.__i18nMissing ||= new Set()).add(key);
    let s = dict[key] ?? en[key] ?? key;
    if (typeof s === 'function') s = s(vars);
    s = String(s).replace(/\{([a-z]+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
    return active === 'qps' ? pseudo(s) : s;
  }, [active]);
  // server messages (validation errors etc.) are translated inside api() with the same dictionaries
  useEffect(() => { setMessageTranslator((msg) => (active === 'qps' ? pseudo(msg) : translateText(active, msg))); }, [active]);
  const tx = useCallback((text) => (active === 'qps' ? pseudo(text) : translateText(active, text)), [active]);
  const value = useMemo(() => ({ lang: active, languages, setLang, t, tx }), [active, languages, setLang, t, tx]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// Shown only when more than one language is available.
export function LanguageSwitcher({ className = '', dark = false }) {
  const { lang, languages, setLang, t } = useI18n();
  if (languages.length < 2) return null;
  return (
    <label className={`flex items-center gap-1.5 text-sm ${dark ? 'text-forest-950' : 'text-white/85'} ${className}`} data-testid="language-switcher">
      <Languages size={18} aria-hidden />
      <span className="sr-only">{t('lang.label')}</span>
      <select aria-label={t('lang.label')} value={lang} onChange={(e) => setLang(e.target.value)} className={`rounded-full border-0 bg-transparent py-1 pl-1 pr-6 text-sm font-semibold ${dark ? '' : 'text-white [&>option]:text-forest-950'}`}>
        {languages.map((l) => <option key={l} value={l}>{LANGUAGE_NAMES[l] || l}</option>)}
      </select>
    </label>
  );
}
