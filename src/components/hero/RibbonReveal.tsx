import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { RIBBON_MOBILE, buildSpine, containRect, headTimeline, pointAt } from './ribbon-paths';
import { burnField, burnFrame, parseRgb } from './burn';
import {
  BURN_DURATION,
  DEFAULT_GLOW_RGB,
  TRAIL_H,
  TRAIL_W,
  createPortraitGL,
  decayTrailCanvas,
  stampTrailSegment,
  trailBrushRadius,
  trailDecayForDt,
  type PortraitGL,
} from './portrait-gl';
import { createAura } from './aura';
import type { HeroImage } from './assets';

export interface SwitchLabels {
  showAlt: string;
  showPhoto: string;
  sub: string;
}

export interface RibbonRevealProps {
  /** Main photo (transparent cut-out). Shown on its own without JS and under reduced motion. */
  photo: HeroImage;
  /** Alternate version with the same pose, revealed by the cursor trail, mobile ribbon, and toggle burn. */
  alt: HeroImage;
  /** Light-theme main photo. The page swaps the photo's sources with the theme (src/lib/hero-photo.ts). */
  photoLight?: HeroImage;
  /** Accessible description of the photo. */
  label?: string;
  /** Localized labels for the portrait switch pill button. */
  switchLabels?: SwitchLabels;
}

const DEFAULT_LABELS: SwitchLabels = {
  showAlt: 'Show aura',
  showPhoto: 'Show photo',
  sub: 'Switch portrait',
};

const T = {
  /** Delay before the initial load burn after the intro overlay clears (or on direct load). */
  afterIntro: 0.25,
  noIntro: 0.2,
  /** Seconds to keep decaying the trail buffer after the last brush stamp. */
  trailHold: 2.2,
  /** Mobile autonomous ribbon rest intervals (seconds). */
  mobileFirstRest: 0.5,
  mobileRest: 2.0,
} as const;

const MOBILE_MQ = '(max-width: 767px)';

type RibbonState = 'idle' | 'waiting' | 'running' | 'paused' | 'static';
type Face = 'photo' | 'alt';
type Phase = 'load' | 'idle' | 'trail' | 'burn' | 'wander' | 'rest';

export default function RibbonReveal({
  photo,
  alt,
  photoLight,
  label = '',
  switchLabels = DEFAULT_LABELS,
}: RibbonRevealProps) {
  const root = useRef<HTMLDivElement>(null);
  const photoImg = useRef<HTMLImageElement>(null);
  const altImg = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const auraRef = useRef<HTMLCanvasElement>(null);

  const pointerMoveRef = useRef<(clientX: number, clientY: number, pointerType: string) => void>(() => {});
  const pointerLeaveRef = useRef<() => void>(() => {});
  const toggleRef = useRef<() => void>(() => {});

  const [state, setState] = useState<RibbonState>('idle');
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia(MOBILE_MQ).matches);
  const loadBurnRef = useRef<boolean | null>(null);
  const [motionKey, setMotionKey] = useState(0);

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MQ);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setMobile(mq.matches);
    const bump = () => setMotionKey((k) => k + 1);
    sync();
    mq.addEventListener('change', sync);
    reduce.addEventListener('change', bump);
    return () => {
      mq.removeEventListener('change', sync);
      reduce.removeEventListener('change', bump);
    };
  }, []);

  useEffect(() => {
    const el = root.current;
    const canvas = canvasRef.current;
    const pImg = photoImg.current;
    const aImg = altImg.current;
    const html = document.documentElement;
    const auraCanvas = auraRef.current;
    if (!el || !canvas || !auraCanvas || !pImg || !aImg) return;

    // Decided once at initial hydration: only perform the load burn if the head script opened on `alt`
    // and `alt` is already decoded (never burn away an image that wasn't on screen yet).
    if (loadBurnRef.current === null) {
      loadBurnRef.current = html.classList.contains('hero-alt') && aImg.complete && aImg.naturalWidth > 0;
    }
    const loadBurn = loadBurnRef.current;

    const setFaceAttr = (f: Face) => el.setAttribute('data-face', f);
    const setPhaseAttr = (p: Phase) => el.setAttribute('data-phase', p);
    const toggleBtn = document.querySelector<HTMLButtonElement>('[data-hero-toggle]');
    const toggleTitleEl = toggleBtn?.querySelector<HTMLElement>('[data-hero-toggle-title]');
    const syncToggleUi = (f: Face, visible = true) => {
      if (!toggleBtn) return;
      toggleBtn.hidden = !visible;
      const isAlt = f === 'alt';
      const nextTitle = isAlt ? switchLabels.showPhoto : switchLabels.showAlt;
      toggleBtn.setAttribute('aria-pressed', isAlt ? 'true' : 'false');
      toggleBtn.setAttribute('aria-label', `${nextTitle} — ${switchLabels.sub}`);
      if (toggleTitleEl) toggleTitleEl.textContent = nextTitle;
    };

    let currentFace: Face = loadBurn ? 'alt' : 'photo';
    setFaceAttr(currentFace);
    syncToggleUi('photo');
    html.classList.remove('hero-alt');

    const onExternalToggle = () => toggleRef.current();
    toggleBtn?.addEventListener('click', onExternalToggle);

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const aura = createAura(auraCanvas, aImg, { still, maxDpr: mobile ? 1.5 : 2 });

    // Reduced motion: no load burn, no trail, no mobile ribbon loop; button/click swaps cleanly.
    if (still) {
      currentFace = 'photo';
      setFaceAttr('photo');
      syncToggleUi('photo');
      el.removeAttribute('data-active');
      el.removeAttribute('data-burning');
      el.removeAttribute('data-phase');
      setState('static');
      toggleRef.current = () => {
        if (!aImg.naturalWidth) return;
        currentFace = currentFace === 'photo' ? 'alt' : 'photo';
        setFaceAttr(currentFace);
        syncToggleUi(currentFace);
        aura.set(currentFace === 'alt');
      };
      pointerMoveRef.current = () => {};
      pointerLeaveRef.current = () => {};
      return () => {
        aura.dispose();
        toggleBtn?.removeEventListener('click', onExternalToggle);
        el.removeAttribute('data-face');
        toggleRef.current = () => {};
      };
    }

    // ---- renderer setup (WebGL1 primary, 2D canvas fallback if WebGL is unavailable) --------
    const glRenderer: PortraitGL | null = createPortraitGL(canvas);
    const ctx2d = glRenderer ? null : canvas.getContext('2d');
    if (!glRenderer && !ctx2d) {
      setFaceAttr('photo');
      setState('static');
      return () => {
        aura.dispose();
        toggleBtn?.removeEventListener('click', onExternalToggle);
        el.removeAttribute('data-face');
      };
    }
    // The theme switch swaps the photo's sources (light/dark portrait): re-upload it to the GL texture.
    const onPhotoLoad = () => {
      if (!readyDone || !pImg.naturalWidth || !aImg.naturalWidth) return;
      glRenderer?.setImages(pImg, pImg.naturalWidth, pImg.naturalHeight, aImg, aImg.naturalWidth, aImg.naturalHeight);
      if (el.getAttribute('data-active') === '1') renderCurrent();
    };
    pImg.addEventListener('load', onPhotoLoad);
    if (glRenderer) el.setAttribute('data-webgl', 'on');
    else el.removeAttribute('data-webgl');

    // Offscreen 2D trail buffer (192x240, matching Rin's low-res soft radial brush buffer).
    const trailCanvas = document.createElement('canvas');
    trailCanvas.width = TRAIL_W;
    trailCanvas.height = TRAIL_H;
    // Kept in main memory: it is uploaded to WebGL on every frame, and reading a GPU canvas back stalls the page.
    const trailCtx = trailCanvas.getContext('2d', { willReadFrequently: true });

    // Mobile spline path (kept on < 768px per design, rendered through the FBM shader).
    const mobileSpine = buildSpine(RIBBON_MOBILE.points);
    const mobileHead = headTimeline(RIBBON_MOBILE, mobileSpine);

    // ---- sizing ----------------------------------------------------------------------------
    let dpr = 1;
    let cw = 0;
    let ch = 0;
    let boxW = 400;
    let boxH = 500;
    const size = () => {
      const r = el.getBoundingClientRect();
      boxW = Math.max(1, r.width);
      boxH = Math.max(1, r.height);
      dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
      const w = Math.max(1, Math.round(boxW * dpr));
      const h = Math.max(1, Math.round(boxH * dpr));
      if (w === cw && h === ch) return false;
      cw = canvas.width = w;
      ch = canvas.height = h;
      return true;
    };
    size();

    let glowRgb: [number, number, number] = [...DEFAULT_GLOW_RGB];
    const readColours = () => {
      const cs = getComputedStyle(el);
      glowRgb = parseRgb(cs.getPropertyValue('--ribbon-glow') || cs.getPropertyValue('--ribbon-burn'), DEFAULT_GLOW_RGB);
    };
    readColours();

    // 2D fallback burn field (used only when WebGL is disabled in the browser).
    let fbField: Float32Array | null = null;
    let fbHole: HTMLCanvasElement | null = null;
    let fbRim: HTMLCanvasElement | null = null;
    const drawFallback2D = (p: number) => {
      if (!ctx2d || !pImg.naturalWidth || !aImg.naturalWidth) return;
      const bw = 96;
      const bh = 120;
      if (!fbField) {
        fbField = burnField(bw, bh, 11, [bw * 0.49, bh * 0.21]);
        fbHole = document.createElement('canvas');
        fbHole.width = bw;
        fbHole.height = bh;
        fbRim = document.createElement('canvas');
        fbRim.width = bw;
        fbRim.height = bh;
      }
      const holeData = new ImageData(bw, bh);
      const rimData = new ImageData(bw, bh);
      burnFrame(fbField, p, holeData.data, rimData.data, glowRgb);
      fbHole!.getContext('2d')!.putImageData(holeData, 0, 0);
      fbRim!.getContext('2d')!.putImageData(rimData, 0, 0);

      const drawContained = (img: HTMLImageElement) => {
        const r = containRect(img.naturalWidth, img.naturalHeight, cw, ch);
        ctx2d.drawImage(img, r.x, r.y, r.w, r.h);
      };

      ctx2d.globalCompositeOperation = 'source-over';
      ctx2d.clearRect(0, 0, cw, ch);
      ctx2d.drawImage(fbHole!, 0, 0, cw, ch);
      ctx2d.globalCompositeOperation = 'source-in';
      drawContained(pImg);
      ctx2d.globalCompositeOperation = 'destination-over';
      drawContained(aImg);
      ctx2d.globalCompositeOperation = 'source-over';
      ctx2d.drawImage(fbRim!, 0, 0, cw, ch);
    };

    // ---- animation state -------------------------------------------------------------------
    // `progress`: 0 = alt, 1 = photo (matches Rin's `uProgress`).
    let progress = loadBurn ? 0 : 1;
    let target = 1;
    let isLoadBurn = false;
    let trailHoldSec = 0;
    let trailDirty = false;
    let lastPointer: [number, number] | null = null;

    // Mobile autonomous wander state
    let mobilePhase: 'rest' | 'wander' = 'rest';
    let mobilePhaseTime = 0;
    let mobileRestTarget: number = T.mobileFirstRest;
    let prevMobilePt: [number, number] | null = null;
    let mobileRestTimer = 0;

    let readyDone = false;
    let started = false;
    let onScreen = true;
    let cancelled = false;
    let rafId = 0;
    let startTimer = 0;
    let lastNow = 0;

    const isPaused = () => document.hidden || !onScreen;

    const setActive = (on: boolean) => {
      if (on) el.setAttribute('data-active', '1');
      else el.removeAttribute('data-active');
    };

    const renderCurrent = () => {
      if (!readyDone) return;
      if (glRenderer) {
        if (trailDirty) {
          glRenderer.updateTrail(trailCanvas);
          trailDirty = false;
        }
        glRenderer.render(progress, glowRgb, boxW, boxH);
      } else if (ctx2d) {
        drawFallback2D(progress);
      }
    };

    const clearTrail = () => {
      trailCtx?.clearRect(0, 0, TRAIL_W, TRAIL_H);
      trailDirty = true;
      trailHoldSec = 0;
      lastPointer = null;
      prevMobilePt = null;
    };

    const scheduleMobileWander = (delaySec: number) => {
      window.clearTimeout(mobileRestTimer);
      mobileRestTimer = 0;
      if (!mobile || !readyDone || isPaused() || cancelled) return;
      mobileRestTimer = window.setTimeout(() => {
        mobileRestTimer = 0;
        if (!mobile || !readyDone || isPaused() || cancelled) return;
        if (progress !== target) return;
        mobilePhase = 'wander';
        mobilePhaseTime = 0;
        prevMobilePt = null;
        setPhaseAttr('wander');
        wake();
      }, Math.max(0, delaySec * 1000));
    };

    const tick = (now: number) => {
      rafId = 0;
      if (cancelled || !readyDone || isPaused()) return;

      const dt = lastNow > 0 ? Math.min(0.064, Math.max(0.001, (now - lastNow) / 1000)) : 1 / 60;
      lastNow = now;

      let burning = progress !== target;

      // 1. Advance uProgress linearly over 1.3 s (Rin's exact sweep).
      if (burning) {
        const step = dt / BURN_DURATION;
        if (progress < target) progress = Math.min(target, progress + step);
        else progress = Math.max(target, progress - step);

        if (progress === target) {
          burning = false;
          currentFace = target === 1 ? 'photo' : 'alt';
          setFaceAttr(currentFace);
          el.removeAttribute('data-burning');
          if (isLoadBurn) {
            isLoadBurn = false;
            loadBurnRef.current = false;
          }
          if (mobile) {
            mobilePhase = 'rest';
            mobilePhaseTime = 0;
            mobileRestTarget = T.mobileFirstRest;
          }
        }
      }

      // 2. Advance mobile autonomous ribbon along RIBBON_MOBILE when not burning.
      let mobileWandering = false;
      if (mobile && !burning && trailCtx) {
        if (mobilePhase === 'wander') {
          mobilePhaseTime += dt;
          if (mobilePhaseTime <= RIBBON_MOBILE.duration) {
            mobileWandering = true;
            const s = mobileHead(mobilePhaseTime);
            if (s >= 0 && s <= mobileSpine.length) {
              const [fx, fy] = pointAt(mobileSpine, s);
              const tx = (fx / 400) * TRAIL_W;
              const ty = (fy / 500) * TRAIL_H;
              const [px, py] = prevMobilePt ?? [tx, ty];
              stampTrailSegment(trailCtx, px, py, tx, ty, 20, 0.4);
              prevMobilePt = [tx, ty];
              trailHoldSec = 1.6;
              trailDirty = true;
            } else {
              prevMobilePt = null;
            }
          } else {
            mobilePhase = 'rest';
            mobilePhaseTime = 0;
            mobileRestTarget = T.mobileRest;
            prevMobilePt = null;
            setPhaseAttr('rest');
          }
        }
      }

      // 3. Decay the offscreen trail canvas smoothly (time-normalised for 60 Hz / 120 Hz ProMotion).
      if (trailHoldSec > 0 && trailCtx) {
        // Accelerate decay slightly during a full burn so the portrait settles cleanly at the end.
        const decayMult = burning ? 1.8 : 1;
        decayTrailCanvas(trailCtx, TRAIL_W, TRAIL_H, trailDecayForDt(dt * decayMult));
        trailDirty = true;
        trailHoldSec = Math.max(0, trailHoldSec - dt * decayMult);
        if (trailHoldSec === 0) {
          trailCtx.clearRect(0, 0, TRAIL_W, TRAIL_H);
        }
      }

      const needActive = burning || trailHoldSec > 0 || mobileWandering;
      if (needActive) {
        if (!burning && !mobile) setPhaseAttr('trail');
        renderCurrent();
        setActive(true);
        rafId = requestAnimationFrame(tick);
      } else {
        // Settled: clear WebGL canvas, hand display back to the static <picture><img>, and stop rAF!
        glRenderer?.clear();
        ctx2d?.clearRect(0, 0, cw, ch);
        setActive(false);
        setPhaseAttr(mobile ? 'rest' : 'idle');
        lastNow = 0;
        if (mobile) {
          scheduleMobileWander(mobileRestTarget);
        }
      }
    };

    const wake = () => {
      if (cancelled || !readyDone || isPaused()) return;
      if (!rafId) {
        lastNow = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    let sizeRaf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(sizeRaf);
      sizeRaf = requestAnimationFrame(() => {
        if (size() && el.hasAttribute('data-active')) {
          renderCurrent();
        }
      });
    });
    ro.observe(el);

    // ---- interactive handlers --------------------------------------------------------------
    pointerMoveRef.current = (clientX: number, clientY: number, pointerType: string) => {
      // Desktop cursor-trail only (mobile keeps its autonomous ribbon + toggle button).
      if (mobile || pointerType === 'touch' || !readyDone || isPaused() || !trailCtx || !glRenderer) return;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      const nx = (clientX - r.left) / r.width;
      const ny = (clientY - r.top) / r.height;
      if (nx < -0.1 || nx > 1.1 || ny < -0.1 || ny > 1.1) {
        lastPointer = null;
        return;
      }
      const tx = nx * TRAIL_W;
      const ty = ny * TRAIL_H;
      const brushR = trailBrushRadius(r.width, TRAIL_W);
      const [px, py] = lastPointer ?? [tx, ty];
      stampTrailSegment(trailCtx, px, py, tx, ty, brushR, 0.35);
      lastPointer = [tx, ty];
      trailHoldSec = T.trailHold;
      trailDirty = true;
      if (progress === target) setPhaseAttr('trail');
      // Render the first active frame synchronously so switching data-active='1' never blinks.
      if (!el.hasAttribute('data-active')) {
        readColours();
        renderCurrent();
        setActive(true);
      }
      wake();
    };

    pointerLeaveRef.current = () => {
      lastPointer = null;
    };

    toggleRef.current = () => {
      if (!readyDone || !aImg.naturalWidth) return;
      window.clearTimeout(mobileRestTimer);
      mobileRestTimer = 0;
      readColours();
      const nextTarget = target > 0.5 ? 0 : 1;
      const nextFace: Face = nextTarget === 1 ? 'photo' : 'alt';
      target = nextTarget;
      isLoadBurn = false;
      lastPointer = null;
      prevMobilePt = null;
      if (mobile) mobilePhase = 'rest';
      syncToggleUi(nextFace);
      aura.set(nextFace === 'alt');
      el.setAttribute('data-burning', '');
      setPhaseAttr('burn');
      if (!el.hasAttribute('data-active')) {
        renderCurrent();
        setActive(true);
      }
      wake();
    };

    // ---- visibility & off-screen pause -----------------------------------------------------
    const pause = () => {
      aura.pause(true);
      if (!started) return;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      window.clearTimeout(mobileRestTimer);
      mobileRestTimer = 0;
      lastNow = 0;
      lastPointer = null;
      setState('paused');
    };
    const resume = () => {
      if (isPaused()) return;
      aura.pause(false);
      if (!started) return;
      setState('running');
      if (!readyDone) return;
      if (progress !== target || trailHoldSec > 0 || (mobile && mobilePhase === 'wander')) {
        wake();
      } else if (mobile) {
        scheduleMobileWander(0.4);
      }
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        if (onScreen) resume();
        else pause();
      },
      { threshold: 0 },
    );
    io.observe(el);
    const onVis = () => (document.hidden ? pause() : resume());
    document.addEventListener('visibilitychange', onVis);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      setActive(false);
      el.removeAttribute('data-burning');
      currentFace = target === 1 ? 'photo' : 'alt';
      setFaceAttr(currentFace);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    // ---- image decode & initial launch -----------------------------------------------------
    const ready = () =>
      Promise.all([pImg, aImg].map((img) => img.decode().catch(() => undefined)));

    const start = (delaySec: number) => {
      started = true;
      setState('running');
      ready().then(() => {
        if (cancelled) return;
        if (!aImg.naturalWidth || !pImg.naturalWidth) {
          syncToggleUi('photo', false);
          setFaceAttr('photo');
          setState('static');
          started = false;
          return;
        }
        syncToggleUi('photo', true);
        size();
        readColours();
        glRenderer?.setImages(
          pImg,
          pImg.naturalWidth,
          pImg.naturalHeight,
          aImg,
          aImg.naturalWidth,
          aImg.naturalHeight,
        );
        readyDone = true;

        if (loadBurn) {
          progress = 0;
          target = 1;
          currentFace = 'alt';
          setFaceAttr('alt');
          syncToggleUi('photo');
          startTimer = window.setTimeout(() => {
            startTimer = 0;
            if (cancelled) return;
            isLoadBurn = true;
            setPhaseAttr('load');
            el.setAttribute('data-burning', '');
            renderCurrent();
            setActive(true);
            if (isPaused()) pause();
            else wake();
          }, Math.max(0, delaySec * 1000));
        } else {
          progress = 1;
          target = 1;
          currentFace = 'photo';
          setFaceAttr('photo');
          syncToggleUi('photo');
          setPhaseAttr(mobile ? 'rest' : 'idle');
          if (isPaused()) {
            pause();
          } else if (mobile) {
            scheduleMobileWander(T.mobileFirstRest);
          }
        }
      });
    };

    let introMo: MutationObserver | null = null;
    if (html.classList.contains('intro-pending')) {
      setState('waiting');
      introMo = new MutationObserver(() => {
        if (html.classList.contains('intro-pending')) return;
        introMo?.disconnect();
        introMo = null;
        start('introSkipped' in html.dataset ? T.noIntro : T.afterIntro);
      });
      introMo.observe(html, { attributes: true, attributeFilter: ['class'] });
    } else {
      start(T.noIntro);
    }

    return () => {
      cancelled = true;
      aura.dispose();
      introMo?.disconnect();
      io.disconnect();
      ro.disconnect();
      cancelAnimationFrame(sizeRaf);
      if (rafId) cancelAnimationFrame(rafId);
      window.clearTimeout(startTimer);
      window.clearTimeout(mobileRestTimer);
      document.removeEventListener('visibilitychange', onVis);
      toggleBtn?.removeEventListener('click', onExternalToggle);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      pImg.removeEventListener('load', onPhotoLoad);
      clearTrail();
      trailCanvas.width = trailCanvas.height = 0;
      if (fbHole) fbHole.width = fbHole.height = 0;
      if (fbRim) fbRim.width = fbRim.height = 0;
      glRenderer?.dispose();
      el.removeAttribute('data-webgl');
      el.removeAttribute('data-active');
      el.removeAttribute('data-face');
      el.removeAttribute('data-phase');
      el.removeAttribute('data-burning');
      pointerMoveRef.current = () => {};
      pointerLeaveRef.current = () => {};
      toggleRef.current = () => {};
    };
  }, [mobile, motionKey]);

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    pointerMoveRef.current(e.clientX, e.clientY, e.pointerType);
  };

  const onPointerLeave = () => {
    pointerLeaveRef.current();
  };

  const onPortraitClick = () => {
    toggleRef.current();
  };

  return (
    <div
      ref={root}
      className="ribbon"
      data-ribbon={state}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      onClick={onPortraitClick}
    >
      <canvas ref={auraRef} className="ribbon-aura" aria-hidden="true" />
      <picture
        data-photo-dark={photoLight ? JSON.stringify({ src: photo.src, sources: photo.sources }) : undefined}
        data-photo-light={photoLight ? JSON.stringify({ src: photoLight.src, sources: photoLight.sources }) : undefined}
      >
        {photo.sources.map((s) => (
          <source key={s.type} type={s.type} srcSet={s.srcset} sizes={photo.sizes} />
        ))}
        <img
          ref={photoImg}
          className="ribbon-img"
          data-hero-photo
          src={photo.src}
          alt={label}
          decoding="async"
          fetchPriority="low"
        />
      </picture>
      <picture>
        {alt.sources.map((s) => (
          <source key={s.type} type={s.type} srcSet={s.srcset} sizes={alt.sizes} />
        ))}
        <img
          ref={altImg}
          className="ribbon-img ribbon-alt-full"
          data-hero-alt
          src={alt.src}
          alt=""
          aria-hidden="true"
          decoding="async"
          fetchPriority="low"
        />
      </picture>
      <canvas ref={canvasRef} className="ribbon-canvas" aria-hidden="true" />
    </div>
  );
}
