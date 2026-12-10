import { useEffect, useRef, useState } from 'react';
import LogoA from '../shell/LogoA';

interface Props {
  photo: string;
  name: string;
  role: string;
  labelFront?: string;
  labelBack?: string;
}

const W = 352; // stage reference width (px); the stage is centred, so x = width / 2
const STRAP_SEGS = 9;
const STRAP_LEN = 200; // anchor -> clip
const CARD_COM = 150; // clip -> card centre of mass
const STATIC_TILT = 4; // degrees
const DRAG_THRESHOLD = 5;

type P = { x: number; y: number; px: number; py: number };

const pathOf = (pts: { x: number; y: number }[]) =>
  pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

/** Static pose: strap hangs at the tilt angle, card rotated to match. */
function staticPose(w: number) {
  const a = (STATIC_TILT * Math.PI) / 180;
  const ax = w / 2;
  const clip = { x: ax + Math.sin(a) * STRAP_LEN, y: Math.cos(a) * STRAP_LEN };
  return { anchor: { x: ax, y: 0 }, clip, angle: STATIC_TILT };
}

export default function Lanyard({ photo, name, role, labelFront, labelBack }: Props) {
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [mode, setMode] = useState<'on' | 'off'>('off');
  const [ready, setReady] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const strap = useRef<SVGPathElement>(null);
  const stitch = useRef<SVGPathElement>(null);
  const wake = useRef<() => void>(() => {});

  const flip = () => setSide((s) => (s === 'front' ? 'back' : 'front'));

  const w0 = W;
  const s0 = staticPose(w0);
  const d0 = `M${s0.anchor.x} 0 L${s0.clip.x.toFixed(1)} ${s0.clip.y.toFixed(1)}`;
  const t0 = `translate(${s0.clip.x.toFixed(1)}px, ${s0.clip.y.toFixed(1)}px) rotate(${STATIC_TILT}deg)`;

  useEffect(() => {
    const el = root.current!;
    const cardEl = card.current!;
    const mqNarrow = matchMedia('(max-width: 767px)');
    const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
    let cleanup = () => {};

    const setup = () => {
      cleanup();
      const physics = !mqNarrow.matches && !mqReduce.matches;
      setMode(physics ? 'on' : 'off');
      if (!physics) {
        const w = el.clientWidth;
        const s = staticPose(w);
        strap.current?.setAttribute('d', `M${s.anchor.x} 0 L${s.clip.x.toFixed(1)} ${s.clip.y.toFixed(1)}`);
        stitch.current?.setAttribute('d', `M${s.anchor.x} 0 L${s.clip.x.toFixed(1)} ${s.clip.y.toFixed(1)}`);
        cardEl.style.transform = `translate(${s.clip.x.toFixed(1)}px, ${s.clip.y.toFixed(1)}px) rotate(${s.angle}deg)`;
        cleanup = () => {};
        return;
      }

      const ax = () => el.clientWidth / 2;
      const segLen = STRAP_LEN / STRAP_SEGS;
      // strap points 0..STRAP_SEGS (last = clip), then card centre of mass.
      const pts: P[] = [];
      const lens: number[] = [];
      const x0 = ax();
      for (let i = 0; i <= STRAP_SEGS; i++) pts.push({ x: x0, y: i * segLen, px: x0, py: i * segLen });
      pts.push({ x: x0, y: STRAP_LEN + CARD_COM, px: x0, py: STRAP_LEN + CARD_COM });
      for (let i = 1; i < pts.length; i++) lens.push(i === pts.length - 1 ? CARD_COM : segLen);
      const total = lens.reduce((a, b) => a + b, 0);
      // Initial nudge so it settles from a slight sway rather than being dead still.
      pts[pts.length - 1].px -= 3;

      let raf = 0;
      let running = false;
      let onScreen = true;
      let dragging = false;
      let target = { x: 0, y: 0 };
      let still = 0;
      let last = performance.now();

      const render = () => {
        const clip = pts[STRAP_SEGS];
        const com = pts[pts.length - 1];
        const d = pathOf(pts.slice(0, STRAP_SEGS + 1));
        strap.current?.setAttribute('d', d);
        stitch.current?.setAttribute('d', d);
        const angle = (Math.atan2(clip.x - com.x, com.y - clip.y) * 180) / Math.PI;
        cardEl.style.transform = `translate(${clip.x.toFixed(1)}px, ${clip.y.toFixed(1)}px) rotate(${angle.toFixed(2)}deg)`;
      };

      const step = (dt: number) => {
        const damp = dragging ? 0.97 : 0.992;
        const g = 2200 * dt * dt;
        for (let i = 1; i < pts.length; i++) {
          const p = pts[i];
          const vx = (p.x - p.px) * damp;
          const vy = (p.y - p.py) * damp;
          p.px = p.x;
          p.py = p.y;
          p.x += vx;
          p.y += vy + g;
        }
        pts[0].x = pts[0].px = ax();
        pts[0].y = pts[0].py = 0;
        for (let it = 0; it < 14; it++) {
          for (let i = 0; i < lens.length; i++) {
            const a = pts[i];
            const b = pts[i + 1];
            let dx = b.x - a.x;
            let dy = b.y - a.y;
            const dist = Math.hypot(dx, dy) || 1e-6;
            const diff = (dist - lens[i]) / dist;
            dx *= diff;
            dy *= diff;
            if (i === 0) {
              b.x -= dx;
              b.y -= dy;
            } else {
              a.x += dx / 2;
              a.y += dy / 2;
              b.x -= dx / 2;
              b.y -= dy / 2;
            }
          }
          if (dragging) {
            const c = pts[pts.length - 1];
            c.x = target.x;
            c.y = target.y;
          }
        }
        if (dragging) {
          const c = pts[pts.length - 1];
          c.px = c.x;
          c.py = c.y;
        }
      };

      const speed = () => {
        let m = 0;
        for (const p of pts) m = Math.max(m, Math.abs(p.x - p.px) + Math.abs(p.y - p.py));
        return m;
      };

      const tick = (now: number) => {
        raf = 0;
        if (!onScreen) {
          running = false;
          return;
        }
        const dt = Math.min(0.033, (now - last) / 1000) || 0.016;
        last = now;
        step(dt);
        render();
        still = !dragging && speed() < 0.03 ? still + 1 : 0;
        if (still > 30) {
          running = false;
          return;
        }
        raf = requestAnimationFrame(tick);
      };
      const start = () => {
        if (running || !onScreen) return;
        running = true;
        still = 0;
        last = performance.now();
        raf = requestAnimationFrame(tick);
      };
      wake.current = start;

      // Pointer interaction
      let grab = { x: 0, y: 0 };
      let down: { x: number; y: number; id: number } | null = null;
      let moved = false;
      const local = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      };
      const clamp = (p: { x: number; y: number }) => {
        const a = { x: ax(), y: 0 };
        const dx = p.x - a.x;
        const dy = p.y - a.y;
        const d = Math.hypot(dx, dy);
        const max = total - 2;
        return d > max ? { x: a.x + (dx / d) * max, y: a.y + (dy / d) * max } : p;
      };
      const onDown = (e: PointerEvent) => {
        if (e.button !== 0) return;
        const l = local(e);
        const com = pts[pts.length - 1];
        grab = { x: com.x - l.x, y: com.y - l.y };
        down = { x: e.clientX, y: e.clientY, id: e.pointerId };
        moved = false;
        cardEl.setPointerCapture(e.pointerId);
      };
      const onMove = (e: PointerEvent) => {
        if (!down || e.pointerId !== down.id) return;
        if (!moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) >= DRAG_THRESHOLD) {
          moved = true;
          dragging = true;
          el.classList.add('is-dragging');
        }
        if (dragging) {
          const l = local(e);
          target = clamp({ x: l.x + grab.x, y: l.y + grab.y });
          start();
        }
      };
      const onUp = (e: PointerEvent) => {
        if (!down || e.pointerId !== down.id) return;
        try {
          cardEl.releasePointerCapture(e.pointerId);
        } catch {}
        down = null;
        if (dragging) {
          dragging = false;
          el.classList.remove('is-dragging');
          start();
        } else if (e.type === 'pointerup') {
          flip();
          start();
        }
      };
      cardEl.addEventListener('pointerdown', onDown);
      cardEl.addEventListener('pointermove', onMove);
      cardEl.addEventListener('pointerup', onUp);
      cardEl.addEventListener('pointercancel', onUp);

      const io = new IntersectionObserver((es) => {
        onScreen = es[es.length - 1].isIntersecting;
        if (onScreen) start();
      });
      io.observe(el);
      const ro = new ResizeObserver(() => {
        render();
        start();
      });
      ro.observe(el);

      render();
      start();

      cleanup = () => {
        cancelAnimationFrame(raf);
        running = false;
        io.disconnect();
        ro.disconnect();
        cardEl.removeEventListener('pointerdown', onDown);
        cardEl.removeEventListener('pointermove', onMove);
        cardEl.removeEventListener('pointerup', onUp);
        cardEl.removeEventListener('pointercancel', onUp);
        wake.current = () => {};
      };
    };

    setup();
    setReady(true);
    mqNarrow.addEventListener('change', setup);
    mqReduce.addEventListener('change', setup);
    return () => {
      mqNarrow.removeEventListener('change', setup);
      mqReduce.removeEventListener('change', setup);
      cleanup();
    };
  }, []);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      flip();
    }
  };
  // Static mode has no pointer handlers attached, so clicks flip via onClick there.
  const onClick = () => {
    if (mode === 'off') flip();
  };

  return (
    <div
      ref={root}
      className="lanyard"
      data-lanyard
      data-physics={mode}
      data-ready={ready ? 'true' : 'false'}
    >
      <svg className="lanyard-strap" aria-hidden="true" focusable="false">
        <path ref={strap} d={d0} />
        <path ref={stitch} className="lanyard-stitch" d={d0} />
      </svg>
      <div
        ref={card}
        className="lanyard-card"
        data-lanyard-card
        data-side={side}
        role="button"
        tabIndex={0}
        aria-pressed={side === 'back'}
        aria-label={side === 'front' ? labelFront : labelBack}
        onKeyDown={onKey}
        onClick={onClick}
        style={{ transform: t0 }}
      >
        <div className="lanyard-flip">
          <div className="lanyard-face lanyard-face--front">
            <span className="lanyard-clip" aria-hidden="true" />
            <span className="lanyard-hole" aria-hidden="true" />
            <span className="lanyard-badge" aria-hidden="true">ID</span>
            <div className="lanyard-photo">
              <img src={photo} alt="" draggable={false} />
            </div>
            <div className="lanyard-meta">
              <p className="lanyard-name">{name}</p>
              <p className="lanyard-role">{role}</p>
            </div>
          </div>
          <div className="lanyard-face lanyard-face--back" aria-hidden="true">
            <span className="lanyard-clip" />
            <span className="lanyard-hole" />
            <LogoA size={128} />
          </div>
        </div>
      </div>
    </div>
  );
}
