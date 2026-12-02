// One small wrapper around fetch so every page talks to the server the same way.
const TOKEN_KEY = 'tv_token';
export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } };
export const setToken = (t) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* storage unavailable */ } };

// Set by the language provider so error messages from the server reach the visitor in their language.
let translateMsg = (s) => s;
export const setMessageTranslator = (fn) => { translateMsg = fn; };
export const tr = (s) => translateMsg(s);
export const currentLang = () => { try { return localStorage.getItem('tv_lang') || 'en'; } catch { return 'en'; } };

export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) });
  } catch {
    throw new Error(translateMsg('Could not reach the server. Check your connection and try again.'));
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(translateMsg(data.error || 'Something went wrong. Please try again.')); e.status = res.status; e.code = data.code; throw e; }
  return data;
}

export const qs = (obj) => {
  const p = new URLSearchParams();
  Object.entries(obj).forEach(([k, v]) => { if (v !== '' && v !== undefined && v !== null && v !== false) p.set(k, v); });
  const s = p.toString();
  return s ? `?${s}` : '';
};
