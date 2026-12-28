/**
 * HandReach motion layer (behaviour only; visuals live in HandReach.astro + contact.css).
 *
 * - Scroll parallax: back < arm < front, written to the individual `translate`/`scale` properties so
 *   the pose `transform` rules in contact.css stay untouched. Phones (<768px) move only the arm.
 * - Grip: at ~70% of the section's entry `data-state` goes closed → open; scrolling back closes it.
 *   While open the envelope floats and spins on Y (cross-faded render frames, see spinView).
 * - The hand and the envelope are Blender sprite sheets: `--frame` picks the frame, contact.css holds the
 *   resting frame of every state.
 * - "Send message" / the envelope: spin settles facing front → `flap-open` → the letter slides out
 *   and grows into the centred form (`letter-out`, a modal dialog), focus on Name.
 * - ×, Escape or a click on the dimmed backdrop reverses it and returns focus to "Send message".
 *   Typed values are kept. A successful send shows the status briefly, then closes the letter.
 * - Reduced motion: no parallax, spin or envelope animation; the hand is open at once and the letter
 *   appears with a short fade.
 * - Spin/float pause while the section is off screen.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export type HandState = 'closed' | 'open';
export type EnvelopeState = 'closed' | 'flap-open' | 'letter-out';

/** Fraction of the section's entry (top hits viewport bottom → top hits viewport top) that opens the hand. */
export const OPEN_AT = 0.7;
/** How long a successful send stays readable before the letter goes back in (ms). */
export const SENT_HOLD_MS = 1400;

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
/** Letter in the envelope: rises once the flap is out of the way, drops back before it closes. */
const LETTER_OUT = `transform 0.4s ${EASE} 0.28s, opacity 0.12s ease`;
const LETTER_IN = `transform 0.3s ${EASE}, opacity 0.12s ease`;
/** Envelope pose changes (closed ↔ open). Turned off while the letter is out. */
const ENVELOPE_T = `transform 0.75s ${EASE}, filter 0.6s ease, z-index 0s linear 0.3s`;
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]):not([tabindex="-1"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Parallax per layer at entry progress `p` (0 = just entering, 1 = section top at viewport top). */
export function layerMotion(p: number, mobile: boolean) {
  const q = 1 - Math.max(0, Math.min(1, p));
  const layer = (dy: number, s0: number) => ({ y: q * dy, scale: 1 - q * (1 - s0) });
  return {
    back: mobile ? null : layer(36, 0.97),
    arm: mobile ? layer(48, 0.92) : layer(90, 0.86),
    front: mobile ? null : layer(150, 0.84),
  };
}

/** Angle of each frame of the envelope's spin: every 5 degrees, but every 1 around edge-on, where the outline
 * changes fastest (same list in scripts/blender/contact.py). */
export const SPIN = Array.from({ length: 360 }, (_, a) => a).filter((a) => a % 5 === 0 || Math.abs((a % 180) - 90) < 5);
/** The spin sheet holds them in columns of this many. */
const SPIN_ROWS = 22;
/** Render camera distance (70 cm) over the width of a cell (28 cm). */
const SPIN_DEPTH = 70 / 28;
/** Envelope thickness over its width: keeps the edge-on view from collapsing to nothing. */
const SPIN_EDGE = 1.2 / 24;

/**
 * How to draw the envelope at `ry` degrees from two rendered frames: the frame just before it and the one
 * after it (shown at opacity `mix`). Each is stretched to the real angle: `sx` narrows or widens it and `px`
 * is its perspective term (per cell width), so both outlines coincide and only the light is cross-faded.
 */
export function spinView(ry: number) {
  const turn = ((ry % 360) + 360) % 360;
  const n = SPIN.findLastIndex((a) => a <= turn);
  const next = SPIN[n + 1] ?? 360;
  const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  const from = (k: number) => {
    const a = ((SPIN[k] ?? 0) * Math.PI) / 180;
    const [cn, sn] = [Math.cos(a), Math.sin(a)];
    const width = (x: number, y: number) => Math.abs(x) + SPIN_EDGE * Math.abs(y);
    return {
      frame: k,
      sx: width(c, s) / width(cn, sn),
      px: (s - sn) / (SPIN_DEPTH * (cn < 0 ? -1 : 1) * Math.max(Math.abs(cn), SPIN_EDGE)),
    };
  };
  return { a: from(n), b: from((n + 1) % SPIN.length), mix: (turn - SPIN[n]!) / (next - SPIN[n]!) };
}

/** Plays a sprite sheet between two frames; it can be turned around halfway. */
function sheetPlayer(el: HTMLElement | null, onFrame?: (f: number) => void) {
  const s = { f: 0 };
  return (to: number, duration: number) =>
    tween(
      gsap.to(s, {
        f: to,
        duration,
        ease: 'power1.inOut',
        overwrite: true,
        onStart: () => apply(),
        onUpdate: () => apply(),
      }),
    );
  function apply() {
    const f = Math.round(s.f);
    el?.style.setProperty('--frame', String(f));
    onFrame?.(f);
  }
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const tween = (t: gsap.core.Animation) => new Promise<void>((r) => t.eventCallback('onComplete', () => r()));

export function initHandReach(section: HTMLElement): () => void {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const q = <T extends Element = HTMLElement>(sel: string) => section.querySelector<T>(sel);
  const back = q('[data-hand-layer="back"]');
  const arm = q('[data-hand-layer="arm"]');
  const front = q('[data-hand-layer="front"]');
  const envelope = q('[data-envelope]') as HTMLElement;
  const spinCells = [...section.querySelectorAll<HTMLElement>('.spin-cell')];
  const letter = q('[data-letter]') as HTMLElement;
  const sendBtn = q<HTMLButtonElement>('[data-send-message]') as HTMLButtonElement;
  const closeBtn = q<HTMLButtonElement>('[data-letter-close]');
  const slot = q('[data-contact-form-slot]');
  if (!envelope || !letter || !sendBtn) return () => {};

  const cleanups: (() => void)[] = [];
  const on = <K extends keyof DocumentEventMap>(
    target: EventTarget,
    type: K | string,
    fn: (e: any) => void,
    opts?: AddEventListenerOptions | boolean,
  ) => {
    target.addEventListener(type, fn, opts);
    cleanups.push(() => target.removeEventListener(type, fn, opts));
  };

  // ---- Dialog semantics for the letter ----
  const title = letter.querySelector<HTMLElement>('.letter-to');
  if (title && !title.id) title.id = 'contact-letter-title';
  sendBtn.setAttribute('aria-expanded', 'false');
  const sendLabel = sendBtn.textContent?.trim() ?? '';

  // The envelope doubles as a button while it is in the hand.
  const envAsButton = (yes: boolean) => {
    if (yes) {
      envelope.setAttribute('role', 'button');
      envelope.tabIndex = 0;
      envelope.setAttribute('aria-label', sendLabel);
      envelope.setAttribute('aria-controls', letter.id);
      envelope.style.cursor = 'pointer';
    } else {
      for (const a of ['role', 'tabindex', 'aria-label', 'aria-controls']) envelope.removeAttribute(a);
      envelope.style.cursor = '';
    }
  };
  envAsButton(true);

  const setDialog = (open: boolean) => {
    sendBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      letter.setAttribute('role', 'dialog');
      letter.setAttribute('aria-modal', 'true');
      if (title) letter.setAttribute('aria-labelledby', title.id);
    } else {
      for (const a of ['role', 'aria-modal', 'aria-labelledby']) letter.removeAttribute(a);
    }
    envAsButton(!open);
  };

  const firstField = () =>
    slot?.querySelector<HTMLElement>('input[name="name"]') ??
    letter.querySelector<HTMLElement>(`${FOCUSABLE}:not([data-letter-close])`) ??
    closeBtn;

  // ---- State helpers ----
  const playHand = sheetPlayer(q('[data-hand-sheet]'));
  // while the flap still hangs in front of the pocket, the letter and the pocket layer stay hidden
  const playFlap = sheetPlayer(q('.flap-sheet'), (f) => envelope.toggleAttribute('data-flap-front', f < 5));
  const setPose = (s: HandState) => {
    section.dataset.state = s;
    if (!reduce) void playHand(s === 'open' ? 19 : 0, 0.75);
  };
  const setHand = (s: HandState) => {
    if (section.dataset.state === s) return;
    setPose(s);
    if (s === 'open') startFloat();
    else stopFloat();
  };
  const setEnv = (s: EnvelopeState) => {
    envelope.dataset.envelopeState = s;
  };

  let isOut = false; // letter is out (dialog open)
  let busy = false; // an open/close sequence is running
  let seq = 0;

  // ---- Float/spin (no-ops under reduced motion) ----
  const spinState = { ry: 0, y: 0 };
  const applySpin = () => {
    const { a, b, mix } = spinView(spinState.ry);
    const w = spinCells[0]?.offsetWidth || 1;
    [a, b].forEach(({ frame, sx, px }, i) => {
      const cell = spinCells[i];
      if (!cell) return;
      cell.style.setProperty('--col', String(Math.floor(frame / SPIN_ROWS)));
      cell.style.setProperty('--row', String(frame % SPIN_ROWS));
      cell.style.transform = spinState.ry ? `matrix3d(${sx.toFixed(5)},0,0,${(px / w).toFixed(8)},0,1,0,0,0,0,1,0,0,0,0,1)` : '';
    });
    if (spinCells[1]) spinCells[1].style.opacity = mix.toFixed(3);
    envelope.style.translate = spinState.y ? `0 ${spinState.y.toFixed(2)}px` : '';
  };
  let spin: gsap.core.Tween | null = null;
  let bob: gsap.core.Tween | null = null;
  let inView = true;
  function startFloat() {
    if (reduce || spin || isOut || busy) return;
    spin = gsap.to(spinState, { ry: '+=360', duration: 7, ease: 'none', repeat: -1, onUpdate: applySpin });
    gsap.fromTo(spin, { timeScale: 0 }, { timeScale: 1, duration: 1.4, ease: 'sine.inOut' }); // no jolt at the start
    bob = gsap.to(spinState, { y: -10, duration: 1.8, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 0.3, onUpdate: applySpin });
    if (!inView) {
      spin.pause();
      bob.pause();
    }
  }
  /** Stops the spin and turns the envelope to face front. */
  function stopFloat(duration = 0.6) {
    if (spin) gsap.killTweensOf(spin);
    spin?.kill();
    bob?.kill();
    spin = bob = null;
    if (reduce) return Promise.resolve();
    const home = Math.round(spinState.ry / 360) * 360;
    return tween(
      gsap.to(spinState, {
        ry: home,
        y: 0,
        duration,
        ease: 'power3.out',
        onUpdate: applySpin,
        onComplete: () => {
          spinState.ry = 0;
          applySpin();
        },
      }),
    );
  }

  // ---- Open / close the letter ----
  let opening = false;
  /** Drops any half-run sequence (inline letter transform included). */
  const interrupt = () => {
    seq++;
    gsap.killTweensOf(letter);
    gsap.set(letter, { clearProps: 'transform,transformOrigin' });
  };

  // ---- FLIP between the letter in the envelope and the centred dialog ----
  type Box = { cx: number; cy: number; w: number; h: number; rot: number };
  /** Centre, untransformed size and on-screen rotation of the letter as laid out now (rotation from the envelope). */
  const boxOf = (): Box => {
    const r = letter.getBoundingClientRect();
    const m = new DOMMatrix(letter.parentElement === envelope && envelope.dataset.envelopeState !== 'letter-out' ? getComputedStyle(envelope).transform : 'none');
    const k = Math.hypot(m.a, m.b) || 1;
    const own = new DOMMatrix(getComputedStyle(letter).transform);
    return {
      cx: r.left + r.width / 2,
      cy: r.top + r.height / 2,
      w: letter.offsetWidth * k * Math.hypot(own.a, own.b),
      h: letter.offsetHeight * k * Math.hypot(own.c, own.d),
      rot: (Math.atan2(m.b, m.a) * 180) / Math.PI,
    };
  };
  /** Transform that draws the letter laid out as `to` where `from` is. */
  const flipFrom = (from: Box, to: Box) => ({
    x: from.cx - to.cx,
    y: from.cy - to.cy,
    scaleX: from.w / to.w,
    scaleY: from.h / to.h,
    rotation: from.rot - to.rot,
    transformOrigin: '50% 50%',
  });
  const FLIP_TO = { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 };
  // While the letter is scaled its 100vmax backdrop shadow would scale too and dim only part of the page, so a
  // plain layer of the same colour fades the page instead, and the shadow keeps only its soft edges.
  const DIM = 'rgba(4, 6, 10, 0.78)';
  let activeDim: HTMLElement | null = null;
  const addDim = (opacity: number) => {
    activeDim?.remove(); // left over from a FLIP that was cut short
    const dim = (activeDim = document.createElement('div'));
    dim.setAttribute('aria-hidden', 'true');
    Object.assign(dim.style, { position: 'fixed', inset: '0', zIndex: '999', background: DIM, pointerEvents: 'none', opacity: String(opacity) });
    envelope.insertBefore(dim, letter);
    letter.style.boxShadow = '0 30px 80px rgba(0, 0, 0, 0.6), 0 0 40px rgba(214, 255, 63, 0.12)';
    return dim;
  };
  const endFlip = (dim: HTMLElement) => {
    gsap.set(letter, { clearProps: 'transform,transformOrigin' });
    letter.style.boxShadow = '';
    dim.remove();
    if (activeDim === dim) activeDim = null;
  };

  async function openLetter() {
    if (isOut || opening) return;
    if (busy) interrupt(); // re-opening while the letter is still going back in
    const my = ++seq;
    busy = opening = true;
    try {
      await runOpen(my);
    } finally {
      if (my === seq) opening = false;
    }
  }

  async function runOpen(my: number) {
    if (reduce) {
      section.dataset.state = 'open';
      setEnv('letter-out');
      isOut = true;
      setDialog(true);
      busy = false;
      firstField()?.focus();
      gsap.fromTo(letter, { opacity: 0 }, { opacity: 1, duration: 0.2, clearProps: 'opacity' });
      return;
    }
    if (section.dataset.state !== 'open') {
      setPose('open');
      await wait(650);
      if (my !== seq) return;
    }
    await stopFloat(0.5);
    if (my !== seq) return;
    setEnv('flap-open');
    void playFlap(9, 0.5);
    await wait(700);
    if (my !== seq) return;
    // slide further out of the pocket, then FLIP into the centred dialog
    letter.style.transition = 'none';
    await tween(gsap.to(letter, { yPercent: -95, duration: 0.4, ease: 'power2.out' }));
    if (my !== seq) return;
    const first = boxOf();
    gsap.set(letter, { clearProps: 'transform' });
    spinState.ry = spinState.y = 0;
    applySpin();
    // The envelope must drop its pose transform/filter at once: while either is still transitioning it is the
    // containing block of the `position: fixed` letter, which then lands off centre and jumps.
    envelope.style.transition = 'none';
    setEnv('letter-out');
    isOut = true;
    setDialog(true);
    firstField()?.focus({ preventScroll: true });
    const dim = addDim(0);
    await Promise.all([
      tween(gsap.fromTo(letter, flipFrom(first, boxOf()), { ...FLIP_TO, duration: 0.7, ease: 'power3.inOut' })),
      tween(gsap.to(dim, { opacity: 1, duration: 0.45, ease: 'power1.out' })),
    ]);
    endFlip(dim);
    if (my === seq) busy = false;
  }

  /** Letter back into the pocket, flap down over it. */
  async function shut(my: number) {
    letter.style.transition = LETTER_IN;
    letter.style.transform = 'none';
    await wait(180);
    if (my !== seq) return;
    await playFlap(0, 0.45);
    if (my !== seq) return;
    setEnv('closed');
    letter.style.transform = '';
    letter.style.transition = LETTER_OUT;
    busy = false;
    syncGrip();
    if (section.dataset.state === 'open') startFloat();
  }

  async function closeLetter() {
    if (opening && !isOut) {
      // still on the way out of the envelope: just put everything back
      interrupt();
      opening = false;
      setDialog(false);
      sendBtn.focus({ preventScroll: true });
      if (envelope.dataset.envelopeState === 'closed') {
        busy = false;
        syncGrip();
        if (section.dataset.state === 'open') startFloat();
      } else {
        busy = true;
        await shut(seq);
      }
      return;
    }
    if (!isOut) return;
    opening = false;
    const my = ++seq;
    busy = true;
    isOut = false;
    setDialog(false);
    sendBtn.focus({ preventScroll: true });
    if (reduce) {
      setEnv('closed');
      busy = false;
      return;
    }
    gsap.killTweensOf(letter);
    letter.style.transition = 'none';
    // Shrink while still `letter-out` (fixed, upright, page dimmed), towards where the letter sits in the
    // envelope; only then hand it back to the envelope, so it never tilts or jumps on the way.
    const first = boxOf();
    setEnv('flap-open');
    const target = boxOf();
    setEnv('letter-out');
    const dim = addDim(1);
    await Promise.all([
      tween(
        gsap.fromTo(
          letter,
          { ...FLIP_TO, transformOrigin: '50% 50%' },
          { ...flipFrom(target, first), duration: 0.6, ease: 'power3.inOut' },
        ),
      ),
      tween(gsap.to(dim, { opacity: 0, duration: 0.5, ease: 'power1.in' })),
    ]);
    if (my !== seq) {
      endFlip(dim);
      return;
    }
    setEnv('flap-open');
    endFlip(dim);
    envelope.style.transition = ENVELOPE_T;
    await shut(my);
  }

  on(sendBtn, 'click', () => void (isOut ? closeLetter() : openLetter()));
  on(envelope, 'click', (e: MouseEvent) => {
    if (!isOut && !letter.contains(e.target as Node)) void openLetter();
  });
  on(envelope, 'keydown', (e: KeyboardEvent) => {
    if (isOut || e.target !== envelope || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    void openLetter();
  });
  if (closeBtn) on(closeBtn, 'click', () => void closeLetter());

  // Escape, focus trap and backdrop clicks while the letter is out.
  on(document, 'keydown', (e: KeyboardEvent) => {
    if (!isOut) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      void closeLetter();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = [...letter.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!items.length) return;
    const firstEl = items[0];
    const lastEl = items[items.length - 1];
    const active = document.activeElement as HTMLElement | null;
    if (!active || !letter.contains(active)) {
      e.preventDefault();
      firstEl.focus();
    } else if (e.shiftKey && active === firstEl) {
      e.preventDefault();
      lastEl.focus();
    } else if (!e.shiftKey && active === lastEl) {
      e.preventDefault();
      firstEl.focus();
    }
  });
  on(
    document,
    'click',
    (e: MouseEvent) => {
      if (!isOut || busy || letter.contains(e.target as Node)) return;
      e.preventDefault();
      e.stopPropagation();
      void closeLetter();
    },
    true,
  );
  on(document, 'focusin', (e: FocusEvent) => {
    if (isOut && !letter.contains(e.target as Node)) firstField()?.focus();
  });

  // A successful send: hold the "sent" status, then put the letter back (the form clears itself).
  if (slot) {
    let sentTimer = 0;
    const mo = new MutationObserver(() => {
      const ok = slot.querySelector('.form-status[data-state="success"]');
      if (!ok || !isOut || sentTimer) return;
      sentTimer = window.setTimeout(() => {
        sentTimer = 0;
        void closeLetter();
      }, SENT_HOLD_MS);
    });
    mo.observe(slot, { subtree: true, attributes: true, attributeFilter: ['data-state'], childList: true });
    cleanups.push(() => {
      mo.disconnect();
      clearTimeout(sentTimer);
    });
  }

  // ---- Reduced motion: open at once, nothing moves ----
  let wantOpen = false;
  let gripProgress = 0;
  function syncGrip() {
    if (reduce) return;
    wantOpen = gripProgress >= OPEN_AT;
    if (isOut || busy) return;
    setHand(wantOpen ? 'open' : 'closed');
  }
  if (reduce) {
    section.dataset.state = 'open';
    return () => cleanups.forEach((f) => f());
  }

  // Smooth pose swaps: the CSS rules define each pose; these transitions move between them.
  const transitions: [HTMLElement | null, string][] = [
    [arm, `transform 0.75s ${EASE}`],
    [front, `opacity 0.6s ${EASE}`],
    [envelope, ENVELOPE_T],
    [letter, LETTER_OUT],
  ];
  for (const [el, t] of transitions) if (el) el.style.transition = t;
  section.querySelectorAll<SVGElement>('.hand-orbit-inner').forEach((el) => {
    el.style.transition = 'opacity 0.6s ease';
  });

  gsap.registerPlugin(ScrollTrigger);
  const mm = window.matchMedia('(max-width: 767.98px)');

  // ---- Parallax (scrubbed proxy → individual transform properties) ----
  const proxy = { p: 0 };
  const apply = () => {
    const m = layerMotion(proxy.p, mm.matches);
    const set = (el: HTMLElement | null, v: { y: number; scale: number } | null) => {
      if (!el) return;
      el.style.translate = v ? `0 ${v.y.toFixed(1)}px` : '';
      el.style.scale = v ? v.scale.toFixed(4) : '';
    };
    set(back, m.back);
    set(arm, m.arm);
    set(front, m.front);
  };
  const parallax = gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: apply,
    scrollTrigger: { trigger: section, start: 'top bottom', end: 'top top', scrub: 0.6 },
  });
  apply();
  on(mm, 'change', apply);

  // ---- Grip ----
  const grip = ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'top top',
    onUpdate: (self) => {
      gripProgress = self.progress;
      if ((gripProgress >= OPEN_AT) !== wantOpen) syncGrip();
    },
    onRefresh: (self) => {
      gripProgress = self.progress;
      syncGrip();
    },
  });
  gripProgress = grip.progress;
  syncGrip();

  // ---- Pause the loop off screen ----
  const io = new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    for (const t of [spin, bob]) t && (inView ? t.resume() : t.pause());
  });
  io.observe(section);

  return () => {
    seq++;
    cleanups.forEach((f) => f());
    io.disconnect();
    grip.kill();
    parallax.scrollTrigger?.kill();
    parallax.kill();
    spin?.kill();
    bob?.kill();
  };
}
