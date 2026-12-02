import { useEffect, useRef, useState } from 'react';
import { Expand, Minus, Move, Plus, RotateCcw } from 'lucide-react';
import { useT } from '../i18n';

// 360° viewer for equirectangular photos (width = 2 × height, e.g. 6000 × 3000).
// The photo is projected onto a sphere with a small WebGL shader: drag to look around in any
// direction, scroll or pinch to zoom, arrow keys / + / − / 0 on the keyboard.
// A photo that is not 2:1 is not a 360° image; it is shown as a flat "wide view" instead of
// pretending to be one.
const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;
uniform sampler2D t;uniform vec2 res;uniform float yaw,pitch,fov;
const float PI=3.14159265358979;
void main(){
  vec2 n=(gl_FragCoord.xy/res)*2.-1.;
  float k=tan(fov*.5);
  vec3 d=normalize(vec3(n.x*k*res.x/res.y,n.y*k,-1.));
  float cp=cos(pitch),sp=sin(pitch);d=vec3(d.x,d.y*cp-d.z*sp,d.y*sp+d.z*cp);
  float cy=cos(yaw),sy=sin(yaw);d=vec3(d.x*cy-d.z*sy,d.y,d.x*sy+d.z*cy);
  float lon=atan(d.x,-d.z),lat=asin(clamp(d.y,-1.,1.));
  gl_FragColor=texture2D(t,vec2(fract(lon/(2.*PI)+.5),.5-lat/PI));
}`;
const DEG = Math.PI / 180;
const clampFov = (f) => Math.min(100 * DEG, Math.max(30 * DEG, f));
const clampPitch = (p) => Math.min(85 * DEG, Math.max(-85 * DEG, p));

export default function Panorama({ src, title }) {
  const t = useT();
  const wrap = useRef(null);
  const canvas = useRef(null);
  const flat = useRef(null);
  const view = useRef({ yaw: 0, pitch: 0, fov: 75 * DEG });
  const draw = useRef(() => {});
  const [mode, setMode] = useState('loading'); // loading | sphere | flat | error
  const [touched, setTouched] = useState(false);
  const flatX = useRef(0);

  // publish the current view for screen readers / tests
  const report = () => {
    const v = view.current, el = wrap.current;
    if (!el) return;
    el.dataset.yaw = (((v.yaw / DEG) % 360) + 360) % 360 > 180 ? ((((v.yaw / DEG) % 360) + 360) % 360 - 360).toFixed(1) : ((((v.yaw / DEG) % 360) + 360) % 360).toFixed(1);
    el.dataset.pitch = (v.pitch / DEG).toFixed(1);
    el.dataset.fov = (v.fov / DEG).toFixed(1);
  };

  useEffect(() => {
    let raf = 0, gl = null, alive = true;
    setMode('loading');
    const img = new Image();
    img.onload = () => {
      if (!alive) return;
      const ratio = img.naturalWidth / img.naturalHeight;
      const c = canvas.current;
      gl = Math.abs(ratio - 2) < 0.02 && c ? c.getContext('webgl', { preserveDrawingBuffer: true, antialias: true }) : null;
      if (!gl) { setMode(Math.abs(ratio - 2) < 0.02 ? 'flat-nogl' : 'flat'); return; }
      const sh = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return s; };
      const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { setMode('flat-nogl'); return; }
      gl.useProgram(prog);
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      // fit very large photos into the GPU's texture limit
      const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      let source = img;
      if (img.naturalWidth > max) { const cv = document.createElement('canvas'); cv.width = max; cv.height = max / 2; cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); source = cv; }
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
      const u = { res: gl.getUniformLocation(prog, 'res'), yaw: gl.getUniformLocation(prog, 'yaw'), pitch: gl.getUniformLocation(prog, 'pitch'), fov: gl.getUniformLocation(prog, 'fov') };
      draw.current = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
        if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
        gl.viewport(0, 0, w, h);
        gl.uniform2f(u.res, w, h); gl.uniform1f(u.yaw, view.current.yaw); gl.uniform1f(u.pitch, view.current.pitch); gl.uniform1f(u.fov, view.current.fov);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        report();
      };
      setMode('sphere');
      draw.current();
    };
    img.onerror = () => alive && setMode('error');
    img.src = src;
    const onResize = () => draw.current();
    window.addEventListener('resize', onResize);
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); draw.current = () => {}; };
  }, [src]);

  // slow drift until the visitor takes over (not with reduced motion)
  useEffect(() => {
    if (touched || mode === 'loading' || mode === 'error' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let raf;
    const tick = () => {
      if (mode === 'sphere') { view.current.yaw += 0.0012; draw.current(); } else if (flat.current) { flatX.current -= 0.35; flat.current.style.backgroundPositionX = `${flatX.current}px`; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [touched, mode]);

  const take = () => setTouched(true);
  const turn = (dyaw, dpitch) => { take(); const v = view.current; v.yaw += dyaw; v.pitch = clampPitch(v.pitch + dpitch); draw.current(); };
  const zoom = (factor) => { take(); view.current.fov = clampFov(view.current.fov * factor); draw.current(); };
  const reset = () => { take(); view.current = { yaw: 0, pitch: 0, fov: 75 * DEG }; draw.current(); };

  // pointer: one finger/mouse drags the view, two fingers pinch to zoom
  const pts = useRef(new Map());
  const last = useRef(null);
  const down = (e) => { take(); e.currentTarget.setPointerCapture(e.pointerId); pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); last.current = null; };
  const move = (e) => {
    if (!pts.current.has(e.pointerId)) return;
    const prev = pts.current.get(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (mode !== 'sphere') { flatX.current += (e.clientX - prev.x) * 1.4; if (flat.current) flat.current.style.backgroundPositionX = `${flatX.current}px`; return; }
    if (pts.current.size === 2) {
      const [a, b] = [...pts.current.values()]; const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (last.current) zoom(last.current / dist);
      last.current = dist;
      return;
    }
    const el = canvas.current; const per = view.current.fov / el.clientHeight;
    turn(-(e.clientX - prev.x) * per, (e.clientY - prev.y) * per);
  };
  const up = (e) => { pts.current.delete(e.pointerId); last.current = null; };
  const wheel = (e) => { if (mode !== 'sphere') return; e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0015)); };
  useEffect(() => { const c = canvas.current; if (!c) return undefined; c.addEventListener('wheel', wheel, { passive: false }); return () => c.removeEventListener('wheel', wheel); });
  const key = (e) => {
    const step = 5 * DEG;
    const map = { ArrowLeft: () => turn(-step, 0), ArrowRight: () => turn(step, 0), ArrowUp: () => turn(0, step), ArrowDown: () => turn(0, -step), '+': () => zoom(0.9), '=': () => zoom(0.9), '-': () => zoom(1 / 0.9), 0: reset };
    if (mode !== 'sphere' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); take(); flatX.current += e.key === 'ArrowLeft' ? 60 : -60; if (flat.current) flat.current.style.backgroundPositionX = `${flatX.current}px`; return; }
    if (map[e.key]) { e.preventDefault(); map[e.key](); }
  };
  const isSphere = mode === 'sphere';
  const isFlat = mode === 'flat' || mode === 'flat-nogl';
  const btn = 'rounded-full bg-forest-950/70 p-2.5 text-white backdrop-blur hover:bg-marigold hover:text-forest-950';
  return (
    <div ref={wrap} data-testid="panorama" data-mode={mode} className="relative overflow-hidden rounded-3xl bg-forest-950">
      <canvas ref={canvas} tabIndex={isSphere ? 0 : -1} role="img" aria-label={`360 degree view of ${title}. Drag to look around; arrow keys turn, plus and minus zoom, 0 resets.`}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
        className={`h-72 w-full cursor-grab touch-none select-none outline-none active:cursor-grabbing sm:h-[26rem] ${isSphere ? '' : 'hidden'}`} />
      {isFlat && <div ref={flat} role="img" tabIndex={0} aria-label={t('Wide view of {title}. Use the left and right arrow keys to look along it.', { title })} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
        className="h-72 cursor-grab touch-pan-y select-none sm:h-[26rem]" style={{ backgroundImage: `url(${src})`, backgroundRepeat: 'repeat-x', backgroundSize: 'auto 100%' }} />}
      {mode === 'loading' && <div className="grid h-72 place-items-center text-white/60 sm:h-[26rem]">{t('Loading view…')}</div>}
      {mode === 'error' && <div className="grid h-72 place-items-center text-white/60 sm:h-[26rem]">{t('The view could not be loaded.')}</div>}
      {(isSphere || isFlat) && <span className="chip pointer-events-none absolute left-4 top-4 bg-marigold text-forest-950">{t(isSphere ? '360° view' : mode === 'flat-nogl' ? '360° photo (flat view — this browser cannot show it in 3D)' : 'Wide view — not a full 360° photo')}</span>}
      {(isSphere || isFlat) && !touched && <span className="pointer-events-none absolute inset-x-0 bottom-4 mx-auto flex w-fit animate-floaty items-center gap-2 rounded-full bg-forest-950/70 px-4 py-2 text-sm font-semibold text-white backdrop-blur"><Move size={15} />{t('Drag to look around')}</span>}
      <div className="absolute right-4 top-4 flex gap-2">
        {isSphere && <><button type="button" onClick={() => zoom(0.85)} aria-label="Zoom in" className={btn}><Plus size={17} /></button><button type="button" onClick={() => zoom(1 / 0.85)} aria-label="Zoom out" className={btn}><Minus size={17} /></button><button type="button" onClick={reset} aria-label="Reset view" className={btn}><RotateCcw size={17} /></button></>}
        <button type="button" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : wrap.current?.requestFullscreen?.())} aria-label="Toggle full screen" className={btn}><Expand size={17} /></button>
      </div>
    </div>
  );
}
