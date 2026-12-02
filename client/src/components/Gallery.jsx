import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Expand, Images, X } from 'lucide-react';
import { ease } from './ui';
import { srcSet } from '../lib/util';
import { useT } from '../i18n';

// Photo mosaic that opens a full-screen slider. Arrow keys and swipe both work.
export default function Gallery({ images = [], title = '' }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const go = useCallback((d) => { setDir(d); setI((x) => (x + d + images.length) % images.length); }, [images.length]);

  useEffect(() => {
    if (!open) return;
    const k = (e) => { if (e.key === 'Escape') setOpen(false); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
    document.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open, go]);

  if (!images.length) return null;
  const show = images.slice(0, 5);
  const fullscreen = () => { const el = document.getElementById('lightbox'); document.fullscreenElement ? document.exitFullscreen() : el?.requestFullscreen?.(); };

  return (
    <>
      <div className={`grid gap-2 overflow-hidden rounded-3xl sm:gap-3 ${show.length > 1 ? 'sm:grid-cols-4 sm:grid-rows-2' : ''} sm:h-[30rem]`}>
        {show.map((src, n) => (
          <motion.button key={src + n} onClick={() => { setI(n); setOpen(true); }} initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: n * 0.08, ease }}
            className={`group relative overflow-hidden bg-forest-900/10 ${n === 0 ? 'aspect-[4/3] sm:col-span-2 sm:row-span-2 sm:aspect-auto' : 'hidden sm:block'} ${show.length === 2 && n === 1 ? 'sm:col-span-2 sm:row-span-2' : ''} ${show.length === 3 && n > 0 ? 'sm:col-span-2' : ''} ${show.length === 4 && n === 3 ? 'sm:col-span-2' : ''}`}
            aria-label={`Open photo ${n + 1} of ${images.length}`}>
            <img src={src} srcSet={srcSet(src)} sizes={n === 0 ? '(min-width: 640px) 50vw, 95vw' : '25vw'} alt={`${title} — photo ${n + 1}`} loading={n === 0 ? 'eager' : 'lazy'} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
            <span className="absolute inset-0 bg-forest-950/0 transition group-hover:bg-forest-950/20" />
            {n === show.length - 1 && images.length > show.length && <span className="absolute inset-0 grid place-items-center bg-forest-950/60 font-display text-2xl font-bold text-white">+{images.length - show.length}</span>}
          </motion.button>
        ))}
      </div>
      <button onClick={() => { setI(0); setOpen(true); }} className="btn-line mt-3 !py-2 text-sm"><Images size={16} />{t('View all {n} photos', { n: images.length })}</button>

      <AnimatePresence>
        {open && (
          <motion.div id="lightbox" className="fixed inset-0 z-[95] flex flex-col bg-forest-950" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="flex items-center justify-between p-4 text-white">
              <span className="text-sm tabular-nums text-white/70">{i + 1} / {images.length}</span>
              <div className="flex gap-2">
                <button onClick={fullscreen} className="rounded-full bg-white/10 p-2.5 hover:bg-white/20" aria-label="Toggle full screen"><Expand size={18} /></button>
                <button onClick={() => setOpen(false)} className="rounded-full bg-white/10 p-2.5 hover:bg-white/20" aria-label="Close gallery"><X size={18} /></button>
              </div>
            </div>
            <div className="relative flex-1 overflow-hidden">
              <AnimatePresence initial={false} custom={dir} mode="popLayout">
                <motion.img key={i} src={images[i]} alt={`${title} — photo ${i + 1}`} custom={dir} drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.5}
                  onDragEnd={(e, info) => { if (info.offset.x < -80) go(1); else if (info.offset.x > 80) go(-1); }}
                  variants={{ enter: (d) => ({ x: d * 120, opacity: 0 }), center: { x: 0, opacity: 1 }, exit: (d) => ({ x: d * -120, opacity: 0 }) }}
                  initial="enter" animate="center" exit="exit" transition={{ duration: 0.4, ease }} className="absolute inset-0 m-auto max-h-full max-w-full cursor-grab object-contain px-2 active:cursor-grabbing sm:px-16" />
              </AnimatePresence>
              {images.length > 1 && (<>
                <button onClick={() => go(-1)} className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white backdrop-blur hover:bg-marigold hover:text-forest-950" aria-label="Previous photo"><ChevronLeft /></button>
                <button onClick={() => go(1)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white backdrop-blur hover:bg-marigold hover:text-forest-950" aria-label="Next photo"><ChevronRight /></button>
              </>)}
            </div>
            <div className="no-scrollbar flex gap-2 overflow-x-auto p-4">
              {images.map((src, n) => (
                <button key={src + n} onClick={() => { setDir(n > i ? 1 : -1); setI(n); }} className={`h-16 w-24 shrink-0 overflow-hidden rounded-xl transition ${n === i ? 'ring-2 ring-marigold' : 'opacity-50 hover:opacity-100'}`} aria-label={`Photo ${n + 1}`}><img src={src} alt="" loading="lazy" className="h-full w-full object-cover" /></button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
