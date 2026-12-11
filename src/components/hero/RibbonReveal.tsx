import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import {
  RIBBON_DESKTOP,
  RIBBON_INVERSE,
  RIBBON_MOBILE,
  bandPieces,
  buildSpine,
  pointAt,
  containRect,
  headTimeline,
  type BandPiece,
  type RibbonPath,
  type Spine,
} from './ribbon-paths';
import { burnField, burnFrame, flameSprite, parseRgb } from './burn';
import type { HeroImage } from './assets';

export interface RibbonRevealProps {
  /** Main photo (transparent cut-out). Shown on its own without JS and under reduced motion. */
  photo: HeroImage;
  /** Alternate version with the same pose, seen through the ribbon and in the full-alt phase. */
  alt: HeroImage;
  /** Accessible description of the photo. */
  label?: string;
}

/**
 * Timings (seconds), after the Rin reference: the load burn, then per cycle a ~6 s wander, a rest
 * on the photo, a burn to the alt, a hold with a shorter inverse ribbon (the photo seen through
 * the band), and a burn back.
 */
const T = {
  /** Delay before the load burn: after the intro overlay is gone / after hydration without it. */
  afterIntro: 0.3,
  noIntro: 0.25,
  loadBurn: 0.6,
  /** Photo alone between the load burn and the first wander (Rin: 0.9 → 1.4 s). */
  firstGap: 0.3,
  /** Start delay when there is no load burn (the photo is already shown). */
  plainStart: 0.6,
  rest: 1.4,
  burn: 0.45,
  altHold: 0.8,
  altHoldEnd: 0.5,
  restAfter: 1.2,
} as const;
const HOVER_DEBOUNCE_MS = 400;
const MOBILE_MQ = '(max-width: 767px)';
/** Face point in the 400x500 frame: the burns start here. */
const FACE: readonly [number, number] = [195, 105];

/** `waiting`: the intro overlay still covers the page; the loop starts once it is gone. */
type RibbonState = 'idle' | 'waiting' | 'running' | 'paused' | 'static';
type Face = 'photo' | 'alt';
type Phase = 'load' | 'gap' | 'wander' | 'rest' | 'burn-out' | 'alt' | 'inverse' | 'burn-in';

export default function RibbonReveal({ photo, alt, label = '' }: RibbonRevealProps) {
  const root = useRef<HTMLDivElement>(null);
  const photoImg = useRef<HTMLImageElement>(null);
  const altImg = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hoverRef = useRef<() => void>(() => {});
  const [state, setState] = useState<RibbonState>('idle');
  // Read on the client from the start: a false → true flip would rerun the main effect, and the
  // rerun no longer sees the head script's `hero-alt` (no load burn). Only effects use it, so the
  // server value (false) cannot cause a hydration mismatch.
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia(MOBILE_MQ).matches);
  /** The load burn, decided once at hydration (null: not yet); later reruns never burn. */
  const loadBurnRef = useRef<boolean | null>(null);
  /** Bumped when prefers-reduced-motion changes, so the loop stops or restarts. */
  const [motionKey, setMotionKey] = useState(0);

  // Track the 768 px breakpoint (the ribbon is simplified below it) and the motion preference.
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
    if (!el || !canvas || !pImg || !aImg) return;
    // The head script shows the alt from the first paint (Rin opens on it); from here on the
    // island owns that, through data-face. Decided once: only when the alt is already decoded
    // (never burn away an image that was not on screen); otherwise straight to the photo.
    if (loadBurnRef.current === null)
      loadBurnRef.current = html.classList.contains('hero-alt') && aImg.complete && aImg.naturalWidth > 0;
    const loadBurn = loadBurnRef.current;
    const setFace = (f: Face) => el.setAttribute('data-face', f);
    const setPhase = (p: Phase) => el.setAttribute('data-phase', p);
    setFace(loadBurn ? 'alt' : 'photo');
    html.classList.remove('hero-alt');

    const ctx = canvas.getContext('2d');
    if (!ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setFace('photo');
      setState('static');
      return () => {
        el.removeAttribute('data-face');
      };
    }

    // ---- geometry -------------------------------------------------------------------------
    type Wander = { path: RibbonPath; spine: Spine; head: (t: number) => number };
    const mkWander = (path: RibbonPath): Wander => {
      const spine = buildSpine(path.points);
      return { path, spine, head: headTimeline(path, spine) };
    };
    const main = mkWander(mobile ? RIBBON_MOBILE : RIBBON_DESKTOP);
    const inverse = mkWander(mobile ? RIBBON_MOBILE : RIBBON_INVERSE);

    // ---- canvas sizing ----------------------------------------------------------------------
    let dpr = 1;
    let cw = 0;
    let ch = 0;
    let k = 1; // frame unit -> canvas px
    let lastDraw: (() => void) | null = null;
    const size = () => {
      const r = el.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
      const w = Math.max(1, Math.round(r.width * dpr));
      const h = Math.max(1, Math.round(r.height * dpr));
      if (w === cw && h === ch) return;
      cw = canvas.width = w;
      ch = canvas.height = h;
      k = cw / 400;
      lastDraw?.();
    };
    let sizeRaf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(sizeRaf);
      sizeRaf = requestAnimationFrame(size);
    });
    ro.observe(el);
    size();

    /**
     * Decoded copies of both images for the canvas: drawing an <img> can decode it again on the
     * main thread (a long task per burn frame on a slow phone); an ImageBitmap is decoded once,
     * off the main thread.
     */
    const bitmaps = new Map<HTMLImageElement, ImageBitmap>();
    const drawImg = (g: CanvasRenderingContext2D, img: HTMLImageElement, W = cw, H = ch) => {
      const bm = bitmaps.get(img);
      const w = bm ? bm.width : img.naturalWidth;
      const h = bm ? bm.height : img.naturalHeight;
      if (!w) return;
      const r = containRect(w, h, W, H);
      g.drawImage(bm ?? img, r.x, r.y, r.w, r.h);
    };
    /**
     * Each image scaled to the canvas once (until the canvas is resized): the band and burn
     * frames then copy pixels 1:1 instead of rescaling the full image on every frame.
     */
    const layers = new Map<HTMLImageElement, HTMLCanvasElement>();
    const dropLayers = () => {
      for (const c of layers.values()) c.width = c.height = 0;
      layers.clear();
    };
    const layer = (img: HTMLImageElement): CanvasImageSource => {
      let c = layers.get(img);
      if (c && c.width === cw && c.height === ch) return c;
      if (!img.naturalWidth) return img; // not loaded (drawImg skips it); never cache an empty layer
      c ??= document.createElement('canvas');
      c.width = cw;
      c.height = ch;
      drawImg(c.getContext('2d')!, img);
      layers.set(img, c);
      return c;
    };
    const drawFull = (g: CanvasRenderingContext2D, img: HTMLImageElement) => {
      const src = layer(img);
      if (src === img) drawImg(g, img);
      else g.drawImage(src, 0, 0);
    };

    let colours = { edge: '#fff3b0', glow: '#ffd60a', burn: [255, 225, 0] as [number, number, number] };
    const readColours = () => {
      const cs = getComputedStyle(el);
      const edge = cs.getPropertyValue('--ribbon-edge').trim() || colours.edge;
      const glow = cs.getPropertyValue('--ribbon-glow').trim() || colours.glow;
      const burn = parseRgb(cs.getPropertyValue('--ribbon-burn'), colours.burn);
      colours = { edge, glow, burn };
    };
    readColours();

    // ---- band ------------------------------------------------------------------------------
    // Flame sprites for the burning tail (a few variants, alternated so the fire flickers).
    const FLAME = 48;
    const flames = [3, 5, 8].map((seed) => {
      const c = document.createElement('canvas');
      c.width = c.height = FLAME;
      const data = new ImageData(FLAME, FLAME);
      data.data.set(flameSprite(FLAME, seed));
      c.getContext('2d')!.putImageData(data, 0, 0);
      return c;
    });
    const drawFlame = (w: Wander, tail: number, t: number) => {
      if (tail <= 0 || tail >= w.spine.length) return;
      const [x, y] = pointAt(w.spine, tail + w.path.segment * 0.05);
      const r = w.path.width * 0.5 * k;
      const f = flames[Math.floor(t * 12) % flames.length];
      ctx.globalAlpha = 0.55 + 0.3 * Math.abs(Math.sin(t * 7.3));
      ctx.drawImage(f, x * k - r, y * k - r, r * 2, r * 2);
      ctx.globalAlpha = 1;
    };
    const tracePieces = (ps: BandPiece[]) => {
      ctx.beginPath();
      for (const p of ps) {
        ctx.moveTo(p.poly[0] * k, p.poly[1] * k);
        for (let i = 2; i < p.poly.length; i += 2) ctx.lineTo(p.poly[i] * k, p.poly[i + 1] * k);
        ctx.closePath();
      }
    };
    const traceEdges = (ps: BandPiece[], bright: boolean) => {
      ctx.beginPath();
      for (const p of ps) {
        // the highlighted edge swaps sides where the band twists over
        const line = (p.sign > 0) === bright ? p.left : p.right;
        ctx.moveTo(line[0] * k, line[1] * k);
        for (let i = 2; i < line.length; i += 2) ctx.lineTo(line[i] * k, line[i + 1] * k);
      }
    };
    /** Canvas area drawn by the last band frame (x, y, w, h), cleared before the next. */
    let dirty: [number, number, number, number] | null = null;
    /** One frame of a wander: `other` seen through the band over `base`. */
    const drawBand = (w: Wander, t: number, other: HTMLImageElement, base: HTMLImageElement) => {
      const head = w.head(t);
      const pieces = bandPieces(w.spine, head - w.path.segment, head, w.path.width, t, w.path.behind);
      ctx.globalCompositeOperation = 'source-over';
      // clear only what the last frame drew, and confine this frame's work to the band's box
      if (dirty) ctx.clearRect(dirty[0], dirty[1], dirty[2], dirty[3]);
      dirty = null;
      if (!pieces.length) return;
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (const p of pieces)
        for (let i = 0; i < p.poly.length; i += 2) {
          x0 = Math.min(x0, p.poly[i]);
          x1 = Math.max(x1, p.poly[i]);
          y0 = Math.min(y0, p.poly[i + 1]);
          y1 = Math.max(y1, p.poly[i + 1]);
        }
      const pad = w.path.width * 0.6; // rim glow and the tail flame
      const bx = Math.max(0, Math.floor((x0 - pad) * k));
      const by = Math.max(0, Math.floor((y0 - pad) * k));
      const bw = Math.min(cw, Math.ceil((x1 + pad) * k)) - bx;
      const bh = Math.min(ch, Math.ceil((y1 + pad) * k)) - by;
      if (bw <= 0 || bh <= 0) return;
      dirty = [bx, by, bw, bh];
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx, by, bw, bh);
      ctx.clip();
      const front = pieces.filter((p) => !p.behind);
      const back = pieces.filter((p) => p.behind);
      if (front.length) {
        ctx.save();
        tracePieces(front);
        ctx.clip();
        drawFull(ctx, other);
        ctx.restore();
        // the tail end burns away
        drawFlame(w, head - w.path.segment, t);
        // thin bright rim on both borders, one edge brighter (it swaps at the twists)
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = colours.edge;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1 * dpr;
        traceEdges(front, false);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.shadowColor = colours.glow;
        ctx.shadowBlur = 6 * dpr;
        ctx.lineWidth = 1.7 * dpr;
        traceEdges(front, true);
        ctx.stroke();
        ctx.restore();
        // only where the other image has pixels (Rin: outside the figure, nothing but background)
        ctx.globalCompositeOperation = 'destination-in';
        drawFull(ctx, other);
      }
      if (back.length) {
        // behind the figure: the base image covers the band wherever it has pixels
        ctx.save();
        ctx.globalCompositeOperation = 'destination-over';
        tracePieces(back);
        ctx.clip();
        drawFull(ctx, base);
        drawFull(ctx, other);
        ctx.restore();
      }
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over';
    };

    // ---- burn ------------------------------------------------------------------------------
    const BW = mobile ? 80 : 110;
    const BH = Math.round((BW * 5) / 4);
    const mk = (w: number, h: number) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    };
    let burnKit: {
      field: Float32Array;
      hole: HTMLCanvasElement;
      rim: HTMLCanvasElement;
      glow: HTMLCanvasElement;
      fx: HTMLCanvasElement;
      /** `from` at fx size, drawn once per burn (not scaled every frame). */
      fromMask: HTMLCanvasElement;
      /** The image `fromMask` was drawn from. */
      maskOf: HTMLImageElement | null;
      holeData: ImageData;
      rimData: ImageData;
    } | null = null;
    let burnSeed = 11;
    /** Frees the burn buffers at once (a zero-size canvas drops its backing store, Safari too). */
    const releaseKit = () => {
      if (burnKit)
        for (const c of [burnKit.hole, burnKit.rim, burnKit.glow, burnKit.fx, burnKit.fromMask])
          c.width = c.height = 0;
      burnKit = null;
    };
    const kit = () => {
      if (!burnKit) {
        const hole = mk(BW, BH);
        const rim = mk(BW, BH);
        burnKit = {
          field: burnField(BW, BH, burnSeed, [(FACE[0] / 400) * BW, (FACE[1] / 500) * BH]),
          hole,
          rim,
          glow: mk(Math.round(BW / 4), Math.round(BH / 4)),
          fx: mk(1, 1),
          fromMask: mk(1, 1),
          maskOf: null,
          holeData: new ImageData(BW, BH),
          rimData: new ImageData(BW, BH),
        };
      }
      return burnKit;
    };
    /** Burn from the image under the canvas (`from`) to `to`, at progress p. */
    const drawBurn = (p: number, from: HTMLImageElement, to: HTMLImageElement) => {
      const b = kit();
      burnFrame(b.field, p, b.holeData.data, b.rimData.data, colours.burn);
      b.hole.getContext('2d')!.putImageData(b.holeData, 0, 0);
      b.rim.getContext('2d')!.putImageData(b.rimData, 0, 0);
      // The glowing rim (a blurred glow plus the sharp edge) is upscaled from the small burn
      // grid, so its layer is built at half the canvas size (a quarter of the pixels: the burn
      // frames stay short on a phone) and scaled up once.
      const fw = Math.max(1, Math.round(cw / 2));
      const fh = Math.max(1, Math.round(ch / 2));
      if (b.fx.width !== fw || b.fx.height !== fh || b.maskOf !== from) {
        b.fromMask.width = b.fx.width = fw;
        b.fromMask.height = b.fx.height = fh;
        drawImg(b.fromMask.getContext('2d')!, from, fw, fh);
        b.maskOf = from;
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.imageSmoothingEnabled = true;
      ctx.clearRect(0, 0, cw, ch);
      dirty = null;
      // the new image inside the holes
      ctx.drawImage(b.hole, 0, 0, cw, ch);
      ctx.globalCompositeOperation = 'source-in';
      drawFull(ctx, to);
      const fx = b.fx.getContext('2d')!;
      fx.globalCompositeOperation = 'source-over';
      fx.clearRect(0, 0, fw, fh);
      // the glow, doubled up on its small canvas (one upscale instead of two)
      const gg = b.glow.getContext('2d')!;
      gg.clearRect(0, 0, b.glow.width, b.glow.height);
      gg.drawImage(b.rim, 0, 0, b.glow.width, b.glow.height);
      gg.drawImage(b.glow, 0, 0);
      fx.drawImage(b.glow, 0, 0, fw, fh);
      fx.drawImage(b.rim, 0, 0, fw, fh);
      fx.globalCompositeOperation = 'destination-in';
      fx.drawImage(b.fromMask, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(b.fx, 0, 0, cw, ch);
    };
    const clear = () => {
      lastDraw = null;
      dirty = null;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, cw, ch);
    };

    // ---- timeline --------------------------------------------------------------------------
    const prog = { t: 0 };
    const addWander = (tl: gsap.core.Timeline, w: Wander, other: HTMLImageElement, base: HTMLImageElement, from = 0) => {
      tl.call(readColours);
      tl.fromTo(
        prog,
        { t: from },
        {
          t: w.path.duration,
          duration: w.path.duration - from,
          ease: 'none',
          immediateRender: false,
          onUpdate: () => {
            const t = prog.t;
            lastDraw = () => drawBand(w, t, other, base);
            lastDraw();
          },
        },
      );
      tl.call(clear);
    };
    const addBurn = (tl: gsap.core.Timeline, from: HTMLImageElement, to: HTMLImageElement, toFace: Face, dur: number) => {
      tl.call(readColours);
      tl.fromTo(
        prog,
        { t: 0 },
        {
          t: 1,
          duration: dur,
          ease: 'sine.inOut',
          immediateRender: false,
          onStart: () => el.setAttribute('data-burning', ''),
          onUpdate: () => {
            const t = prog.t;
            lastDraw = () => drawBurn(t, from, to);
            lastDraw();
          },
          onComplete: () => {
            setFace(toFace);
            clear();
            el.removeAttribute('data-burning');
            // a new pattern each time, like the reference
            burnSeed += 1;
            releaseKit();
          },
        },
      );
    };

    let tl: gsap.core.Timeline | null = null;
    let boost: gsap.core.Tween | null = null;
    let phase: Phase = 'gap';
    const enter = (p: Phase) => () => {
      phase = p;
      setPhase(p);
    };
    /** One full cycle; `fromFace` starts the wander at the face loop (hover). */
    const cycle = (fromFace = false): gsap.core.Timeline => {
      const c = gsap.timeline();
      c.call(enter('wander'));
      const faceT = main.path.timing.find(([, i]) => i >= main.path.face)?.[0] ?? 0;
      addWander(c, main, aImg, pImg, fromFace ? Math.max(0, faceT - 0.25) : 0);
      c.call(enter('rest'));
      c.to({}, { duration: T.rest });
      c.call(enter('burn-out'));
      addBurn(c, pImg, aImg, 'alt', T.burn);
      c.call(enter('alt'));
      c.to({}, { duration: T.altHold });
      c.call(enter('inverse'));
      addWander(c, inverse, pImg, aImg);
      c.call(enter('alt'));
      c.to({}, { duration: T.altHoldEnd });
      c.call(enter('burn-in'));
      addBurn(c, aImg, pImg, 'photo', T.burn);
      c.call(enter('rest'));
      c.to({}, { duration: T.restAfter });
      return c;
    };
    /** Plays `first` then cycles forever (each cycle is a fresh timeline, nothing accumulates). */
    const play = (first: gsap.core.Timeline) => {
      tl?.kill();
      tl = first;
      tl.eventCallback('onComplete', () => play(cycle()));
      if (paused()) tl.pause();
    };

    let onScreen = true;
    let started = false;
    const paused = () => document.hidden || !onScreen;
    const pause = () => {
      if (!started) return;
      tl?.pause();
      boost?.pause();
      setState('paused');
    };
    const resume = () => {
      if (!started || paused()) return;
      tl?.resume();
      boost?.resume();
      setState('running');
    };

    let lastHover = 0;
    hoverRef.current = () => {
      const now = performance.now();
      if (!started || !tl || paused() || now - lastHover < HOVER_DEBOUNCE_MS) return;
      lastHover = now;
      if (phase === 'rest' && el.getAttribute('data-face') === 'photo') {
        // restart the wander from the face loop instead of waiting for the next cycle
        clear();
        play(cycle(true));
      } else if (phase === 'wander' && !boost) {
        // already wandering: a short boost, never a second band
        const t0 = tl;
        boost = gsap.to(t0, {
          timeScale: 1.6,
          duration: 0.25,
          yoyo: true,
          repeat: 1,
          repeatDelay: 0.9,
          ease: 'sine.inOut',
          onComplete: () => {
            t0.timeScale(1);
            boost = null;
          },
        });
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

    const ready = () =>
      Promise.all(
        [pImg, aImg].map(async (img) => {
          await img.decode().catch(() => undefined);
          if (!img.naturalWidth || typeof createImageBitmap !== 'function') return;
          const bm = await createImageBitmap(img).catch(() => null);
          if (!bm) return;
          if (cancelled) bm.close();
          else bitmaps.set(img, bm);
        }),
      );
    let cancelled = false;
    const start = (delay: number) => {
      started = true;
      setState('running');
      ready().then(() => {
        if (cancelled) return;
        size();
        const first = gsap.timeline();
        if (loadBurn && aImg.naturalWidth && pImg.naturalWidth) {
          first.call(enter('load'), [], delay);
          addBurn(first, aImg, pImg, 'photo', T.loadBurn);
          first.call(() => {
            loadBurnRef.current = false;
          });
          first.call(enter('gap'));
          first.to({}, { duration: T.firstGap });
        } else {
          setFace('photo');
          first.call(enter('gap'));
          first.to({}, { duration: T.plainStart });
        }
        if (!aImg.naturalWidth) {
          // no alternate image: nothing to reveal, keep the photo
          setFace('photo');
          setState('static');
          started = false;
          return;
        }
        first.add(cycle());
        play(first);
        if (paused()) pause();
      });
    };
    // Never animate underneath the intro overlay: wait until it is gone (ended, skipped or timed out).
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
      introMo?.disconnect();
      io.disconnect();
      ro.disconnect();
      cancelAnimationFrame(sizeRaf);
      document.removeEventListener('visibilitychange', onVis);
      tl?.kill();
      boost?.kill();
      clear();
      releaseKit();
      for (const f of flames) f.width = f.height = 0;
      for (const bm of bitmaps.values()) bm.close();
      bitmaps.clear();
      dropLayers();
      el.removeAttribute('data-face');
      el.removeAttribute('data-phase');
      el.removeAttribute('data-burning');
      hoverRef.current = () => {};
    };
  }, [mobile, motionKey]);

  return (
    <div ref={root} className="ribbon" data-ribbon={state} onPointerEnter={() => hoverRef.current()}>
      <picture>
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
