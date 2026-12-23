/**
 * HandReach motion layer (behaviour only; visuals live in HandReach.astro + contact.css).
 *
 * - Scroll parallax: back < arm < front, written to the individual `translate`/`scale` properties so
 *   the pose `transform` rules in contact.css stay untouched. Phones (<768px) move only the arm.
 * - Hands: the same scroll progress scrubs the Blender sprite sheets, relaxed → reaching.
 * - Grip: at ~70% of the section's entry `data-state` goes closed → open; scrolling back closes it.
 *   While open the envelope floats and spins on Y (individual `translate`/`rotate` properties).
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
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]):not([tabindex="-1"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Parallax per layer at entry progress `p` (0 = just entering, 1 = section top at viewport top). */
export function layerMotion(p: number, mobile: boolean) {
  const q = 1 - Math.max(0, Math.min(1, p));
  const layer = (dy: number, s0: number) => ({ y: q * dy, scale: 1 - q * (1 - s0) });
  return {
    back: mobile ? null : layer(36, 0.97),
    arm: mobile ? layer(42, 1) : layer(82, 1),
    front: mobile ? null : layer(144, 0.88),
    /** Outward horizontal retraction (%) of each 3D hand at entry progress `p` (converges to 0 at `p = 1`). */
    handShiftPct: q * (mobile ? 16 : 22),
  };
}

/** Sprite sheet of each hand: 20 frames stacked in one column, 0 = relaxed, last = reaching. */
export const HAND_FRAMES = 20;

/** Sheet frame at entry progress `p`: the fingers stretch out between 45% and 95% of the entry. */
export function handFrame(p: number) {
  const k = Math.max(0, Math.min(1, (p - 0.45) / 0.5));
  return Math.round(k * (HAND_FRAMES - 1));
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const tween = (t: gsap.core.Animation) => new Promise<void>((r) => t.eventCallback('onComplete', () => r()));

export function initHandReach(section: HTMLElement): () => void {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const q = <T extends Element = HTMLElement>(sel: string) => section.querySelector<T>(sel);
  const stage = q('[data-hand-stage]');
  const back = q('[data-hand-layer="back"]');
  const arm = q('[data-hand-layer="arm"]');
  const humanHand = q('[data-hand-human]');
  const robotHand = q('[data-hand-robot]');
  const front = q('[data-hand-layer="front"]');
  const envelope = q('[data-envelope]') as HTMLElement;
  const flap = q('[data-envelope-flap]');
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
  const setHand = (s: HandState) => {
    if (section.dataset.state === s) return;
    section.dataset.state = s;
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
    envelope.style.rotate = spinState.ry ? `y ${spinState.ry.toFixed(2)}deg` : '';
    envelope.style.translate = spinState.y ? `0 ${spinState.y.toFixed(2)}px` : '';
  };
  let spin: gsap.core.Tween | null = null;
  let bob: gsap.core.Tween | null = null;
  let inView = true;
  function startFloat() {
    if (reduce || spin || isOut || busy) return;
    if (stage) stage.style.perspective = '900px';
    spin = gsap.to(spinState, { ry: '+=360', duration: 7, ease: 'none', repeat: -1, onUpdate: applySpin });
    bob = gsap.to(spinState, { y: -10, duration: 1.8, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 0.3, onUpdate: applySpin });
    if (!inView) {
      spin.pause();
      bob.pause();
    }
  }
  /** Stops the spin and turns the envelope to face front. */
  function stopFloat(duration = 0.6) {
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
      section.dataset.state = 'open';
      await wait(650);
      if (my !== seq) return;
    }
    await stopFloat(0.5);
    if (my !== seq) return;
    setEnv('flap-open');
    await wait(520);
    if (my !== seq) return;
    // slide further out of the pocket, then FLIP into the centred dialog
    letter.style.transition = 'none';
    await tween(gsap.to(letter, { yPercent: -95, duration: 0.4, ease: 'power2.out' }));
    if (my !== seq) return;
    const first = letter.getBoundingClientRect();
    gsap.set(letter, { clearProps: 'transform' });
    if (stage) stage.style.perspective = '';
    spinState.ry = spinState.y = 0;
    applySpin();
    setEnv('letter-out');
    isOut = true;
    setDialog(true);
    firstField()?.focus({ preventScroll: true });
    const last = letter.getBoundingClientRect();
    await tween(
      gsap.fromTo(
        letter,
        {
          x: first.left - last.left,
          y: first.top - last.top,
          scaleX: first.width / last.width,
          scaleY: first.height / last.height,
          transformOrigin: '0 0',
        },
        { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.7, ease: 'power3.inOut', clearProps: 'transform,transformOrigin' },
      ),
    );
    if (my === seq) busy = false;
  }

  async function closeLetter() {
    if (opening && !isOut) {
      // still on the way out of the envelope: just put everything back
      interrupt();
      opening = busy = false;
      letter.style.transition = `transform 0.5s ${EASE}`;
      setEnv('closed');
      setDialog(false);
      sendBtn.focus({ preventScroll: true });
      syncGrip();
      if (section.dataset.state === 'open') startFloat();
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
    const first = letter.getBoundingClientRect();
    setEnv('flap-open');
    if (stage) stage.style.perspective = '900px';
    const last = letter.getBoundingClientRect();
    await tween(
      gsap.fromTo(
        letter,
        {
          x: first.left - last.left,
          y: first.top - last.top,
          scaleX: first.width / last.width,
          scaleY: first.height / last.height,
          transformOrigin: '0 0',
        },
        { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.6, ease: 'power3.inOut', clearProps: 'transform,transformOrigin' },
      ),
    );
    if (my !== seq) return;
    letter.style.transition = `transform 0.5s ${EASE}`;
    setEnv('closed');
    await wait(520);
    if (my !== seq) return;
    busy = false;
    syncGrip();
    if (section.dataset.state === 'open') startFloat();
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
    [humanHand, `transform 0.85s ${EASE}`],
    [robotHand, `transform 0.85s ${EASE}`],
    [front, `opacity 0.6s ${EASE}`],
    [envelope, `transform 0.75s ${EASE}, filter 0.6s ease, clip-path 0.75s ${EASE}`],
    [flap, `transform 0.5s ${EASE}, z-index 0s linear 0.25s`],
    [letter, `transform 0.5s ${EASE}`],
  ];
  for (const [el, t] of transitions) if (el) el.style.transition = t;
  section.querySelectorAll<SVGElement>('.hand-orbit-inner, .hand-orb').forEach((el) => {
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
      el.style.scale = v && v.scale !== 1 ? v.scale.toFixed(4) : '';
    };
    set(back, m.back);
    set(arm, m.arm);
    set(front, m.front);
    const dx = m.handShiftPct;
    arm?.style.setProperty('--frame', String(handFrame(proxy.p)));
    if (humanHand) humanHand.style.translate = dx > 0.05 ? `${(-dx).toFixed(2)}% 0` : '';
    if (robotHand) robotHand.style.translate = dx > 0.05 ? `${dx.toFixed(2)}% 0` : '';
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
