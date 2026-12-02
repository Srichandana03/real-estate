import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { api, qs } from '../lib/api';
import { useApp } from '../lib/store';
import { useT } from '../i18n';
import { PropertyCard } from './Cards';

import { recentIds } from '../lib/recent';

/**
 * Listings picked from published properties using what the visitor is looking at, has saved,
 * has viewed and (signed in) the searches they saved. Each card says why it was suggested.
 * onlyWithHistory: render nothing for a visitor with no history (used on the home page).
 */
export default function Recommendations({ forId = '', title, limit = 3, onlyWithHistory = false }) {
  const { saved, user, authReady } = useApp();
  const t = useT();
  const [d, setD] = useState(null);
  const savedKey = saved.join(',');
  useEffect(() => {
    if (!authReady) return undefined;
    let on = true;
    const viewed = recentIds().filter((x) => x !== forId).slice(0, 8);
    api(`/recommendations${qs({ for: forId, saved: user ? '' : saved.join(','), viewed: viewed.join(','), limit })}`).then((x) => on && setD(x)).catch(() => on && setD({ items: [], basis: {} }));
    return () => { on = false; };
  }, [forId, savedKey, user?.id, authReady, limit]); // eslint-disable-line
  if (!d || !d.items.length) return null;
  if (onlyWithHistory && !d.basis.anchors && !d.basis.searches) return null;
  return (
    <section className="mt-20" data-testid="recommendations">
      <h2 className="h-sec mb-2 flex items-center gap-3"><Sparkles className="text-marigold" />{title || t('reco.title')}</h2>
      <p className="mb-8 text-ink/60">{t('reco.subtitle')}</p>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {d.items.map((p, i) => (
          <div key={p.id} data-testid="reco-item" data-id={p.id}>
            <PropertyCard p={p} index={i} />
            {p.reasons?.length > 0 && <p className="mt-2 text-xs text-ink/55" data-testid="reco-why"><b className="text-ink/70">{t('reco.why')}</b> {p.reasons.join(' · ')}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
