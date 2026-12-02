// Recently viewed listings, kept in this browser only (cleared at sign-out).
const RECENT = 'tv_recent';
export const recentIds = () => { try { return JSON.parse(localStorage.getItem(RECENT)) || []; } catch { return []; } };
export const rememberView = (id) => { try { localStorage.setItem(RECENT, JSON.stringify([id, ...recentIds().filter((x) => x !== id)].slice(0, 12))); } catch { /* ignore */ } };
export const forgetViews = () => { try { localStorage.removeItem(RECENT); } catch { /* ignore */ } };
