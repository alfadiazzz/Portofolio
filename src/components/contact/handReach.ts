/**
 * HandReach motion layer (behaviour only; visuals live in HandReach.astro + contact.css).
 *
 * - Scroll parallax: back < arm < front, using the individual `translate`/`scale` properties so the
 *   per-state `transform` rules in contact.css stay untouched. Phones (<768px) move only the arm.
 * - Grip: at ~70% of the section's entry, `data-state` goes closed → opening → open; scrolling back
 *   above that point closes it again. CSS state rules are the endpoints; transitions are added here.
 * - Open: the mail emblem floats up/down and spins on Y (on the inner <img>, so the button's
 *   state transform is kept). Closing settles it back into the grip.
 * - Clicking [data-mail-logo] (Enter/Space too, it is a <button>) glides to the form and focuses it.
 * - Reduced motion: no parallax, no spin, no transitions; the section is shown `open` right away.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { scrollToSection } from '../../lib/smooth-scroll';

export type HandState = 'closed' | 'opening' | 'open';

/** Fraction of the section's entry (top hits viewport bottom → top hits viewport top) that opens the hand. */
export const OPEN_AT = 0.7;
/** How long the `opening` pose is held before settling on `open` (ms). */
export const OPENING_MS = 380;

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** Parallax per layer at entry progress `p` (0 = just entering, 1 = section top at viewport top). */
export function layerMotion(p: number, mobile: boolean) {
  const q = 1 - Math.max(0, Math.min(1, p));
  const layer = (dy: number, s0: number) => ({ y: q * dy, scale: 1 - q * (1 - s0) });
  return {
    back: mobile ? null : layer(36, 0.97),
    arm: mobile ? layer(48, 0.94) : layer(90, 0.9),
    front: mobile ? null : layer(150, 0.84),
  };
}

/** Focus target for the mail emblem: the form's first field, else the mailto/CTA fallback. */
function focusTarget(section: HTMLElement): HTMLElement | null {
  return (
    section.querySelector<HTMLElement>('[data-contact-form-slot] input[name="name"]') ??
    section.querySelector<HTMLElement>('[data-contact-form-slot] input:not([type="hidden"]), [data-contact-form-slot] textarea') ??
    section.querySelector<HTMLElement>('.cta a[href^="mailto:"]')
  );
}

function bindLogoClick(section: HTMLElement) {
  const logo = section.querySelector<HTMLElement>('[data-mail-logo]');
  logo?.addEventListener('click', () => {
    const target = focusTarget(section);
    if (!target) return;
    const slot = section.querySelector<HTMLElement>('[data-contact-form-slot]');
    target.focus({ preventScroll: true });
    scrollToSection(slot && slot.contains(target) ? slot : target);
  });
}

export function initHandReach(section: HTMLElement): () => void {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  bindLogoClick(section);

  if (reduce) {
    section.dataset.state = 'open';
    return () => {};
  }

  const q = <T extends HTMLElement>(sel: string) => section.querySelector<T>(sel);
  const back = q('[data-hand-layer="back"]');
  const arm = q('[data-hand-layer="arm"]');
  const front = q('[data-hand-layer="front"]');
  const logoBtn = q('[data-mail-logo]');
  const logoImg = logoBtn?.querySelector<HTMLElement>('img') ?? null;

  // Smooth state swaps: the CSS rules define each pose, these transitions move between them.
  const transitions: [HTMLElement | null, string][] = [
    [arm, `transform 0.75s ${EASE}`],
    [front, `opacity 0.6s ${EASE}, transform 0.6s ${EASE}`],
    [logoBtn, `transform 0.8s ${EASE}, opacity 0.5s ease, filter 0.6s ease`],
  ];
  for (const [el, t] of transitions) if (el) el.style.transition = t;
  section.querySelectorAll<HTMLElement>('.hand-svg').forEach((el) => {
    el.style.transition = 'opacity 0.45s ease, visibility 0.45s';
  });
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
  const onMq = () => apply();
  mm.addEventListener('change', onMq);

  // ---- Logo float + spin while open ----
  let spin: gsap.core.Tween | null = null;
  let bob: gsap.core.Tween | null = null;
  const startFloat = () => {
    if (!logoImg || spin) return;
    gsap.killTweensOf(logoImg);
    spin = gsap.to(logoImg, { rotationY: '+=360', duration: 6, ease: 'none', repeat: -1 });
    bob = gsap.fromTo(logoImg, { y: 0 }, { y: -10, duration: 1.8, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 0.3 });
  };
  const stopFloat = () => {
    if (!logoImg) return;
    spin?.kill();
    bob?.kill();
    spin = bob = null;
    const r = Number(gsap.getProperty(logoImg, 'rotationY')) || 0;
    const home = Math.round(r / 360) * 360;
    gsap.to(logoImg, {
      y: 0,
      rotationY: home,
      duration: 0.6,
      ease: 'power3.out',
      onComplete: () => void gsap.set(logoImg, { rotationY: 0 }),
    });
  };

  // ---- Grip state ----
  let timer = 0;
  const setState = (s: HandState) => {
    if (section.dataset.state === s) return;
    section.dataset.state = s;
    if (s === 'open') startFloat();
    else stopFloat();
  };
  let wantOpen = false;
  const check = (progress: number) => {
    const open = progress >= OPEN_AT;
    if (open === wantOpen) return;
    wantOpen = open;
    clearTimeout(timer);
    if (open) {
      setState('opening');
      timer = window.setTimeout(() => setState('open'), OPENING_MS);
    } else {
      setState('closed');
    }
  };
  const grip = ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'top top',
    onUpdate: (self) => check(self.progress),
    onRefresh: (self) => check(self.progress),
  });
  check(grip.progress);

  return () => {
    clearTimeout(timer);
    mm.removeEventListener('change', onMq);
    grip.kill();
    parallax.scrollTrigger?.kill();
    parallax.kill();
    spin?.kill();
    bob?.kill();
  };
}
