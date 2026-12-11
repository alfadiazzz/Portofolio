/**
 * Section entrances (Jervin style): heading blocks and cards blur, fade and lift in as they
 * cross ~80 % of the viewport, cards staggered ~0.1 s. Section dividers grow in with them.
 *
 * Targets are `[data-reveal]` elements. `[data-reveal-stagger]` marks a container whose children
 * are revealed one by one. `tagDefaults()` adds these attributes to the known section blocks so
 * every section (and the project pages) get the treatment without per-component markup.
 *
 * Nothing is hidden without JS or under reduced motion: the hidden state only applies under
 * `html.reveal-on`, which this script adds itself. Elements already on screen when it runs are
 * marked revealed at once (no flash). Islands are never tagged (React would drop the classes).
 */
const ON = 'reveal-on';
const IN = 'is-in';
const ANIM = 'is-anim';
/** Per-element delay step inside one batch, and its cap. */
const STEP = 0.09;
const MAX_DELAY = 0.45;
/** Long enough for the longest animation (0.5 s) plus the capped delay. */
const CLEANUP_MS = 1200;

/** Section blocks revealed as a whole (heading block, copy, CTA). */
const BLOCKS = [
  '.sec > .eyebrow',
  '.work > .eyebrow',
  '.sec-heading',
  '.work-heading',
  '.sec > .tech-row',
  '.about-copy',
  '.cta',
  '.case > :not(.case-back)',
];
/** Containers whose children stagger in. */
const GROUPS = ['.work-grid', '.tech-grid', '.exp-list', '.hl-row', '.cert-grid', '.quote-grid'];
/** Sections that get a glowing divider + label pill. */
const SECTIONS = 'main > section.sec, main > section.work';

export function tagDefaults(root: ParentNode = document): void {
  for (const el of root.querySelectorAll<HTMLElement>(BLOCKS.join(','))) {
    if (!el.closest('astro-island')) el.setAttribute('data-reveal', '');
  }
  for (const el of root.querySelectorAll<HTMLElement>(GROUPS.join(','))) {
    if (!el.closest('astro-island')) el.setAttribute('data-reveal-stagger', '');
  }
  for (const sec of root.querySelectorAll<HTMLElement>(SECTIONS)) {
    sec.setAttribute('data-reveal-sec', '');
    const label = sec.querySelector(':scope > .eyebrow')?.textContent?.trim();
    if (label) sec.setAttribute('data-sec-label', label);
  }
}

function inView(el: Element): boolean {
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < innerHeight && r.width + r.height > 0;
}

export function initReveal(): void {
  const html = document.documentElement;
  if (html.classList.contains(ON)) return;
  tagDefaults();
  let reduce = false;
  try {
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {}
  if (reduce || !('IntersectionObserver' in window)) return;

  const targets: HTMLElement[] = [
    ...document.querySelectorAll<HTMLElement>('[data-reveal], [data-reveal-sec]'),
    ...[...document.querySelectorAll<HTMLElement>('[data-reveal-stagger]')].flatMap((g) => [...g.children] as HTMLElement[]),
  ];
  if (!targets.length) return;
  for (const el of targets) {
    el.setAttribute('data-reveal-item', '');
    if (inView(el)) el.classList.add(IN);
  }
  html.classList.add(ON);

  const io = new IntersectionObserver(
    (entries) => {
      const hits = entries
        .filter((e) => e.isIntersecting)
        .map((e) => e.target as HTMLElement)
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      let k = 0;
      for (const el of hits) {
        io.unobserve(el);
        const isSec = el.hasAttribute('data-reveal-sec');
        el.style.setProperty('--reveal-delay', `${isSec ? 0 : Math.min(k++ * STEP, MAX_DELAY)}s`);
        el.classList.add(IN, ANIM);
        window.setTimeout(() => {
          el.classList.remove(ANIM);
          el.style.removeProperty('--reveal-delay');
        }, CLEANUP_MS);
      }
    },
    { rootMargin: '0px 0px -20% 0px', threshold: 0 },
  );
  for (const el of targets) if (!el.classList.contains(IN)) io.observe(el);

  // Items near the page end may never cross the 80 % line: at the bottom, reveal what is on screen.
  // Fallback timer: anything on screen after a short while is shown even if the observer missed it.
  const sweep = () => {
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    const rest = targets.filter((el) => !el.classList.contains(IN) && inView(el));
    if (!rest.length || !atEnd) return;
    for (const el of rest) {
      io.unobserve(el);
      el.classList.add(IN, ANIM);
    }
    window.setTimeout(() => rest.forEach((el) => el.classList.remove(ANIM)), CLEANUP_MS);
  };
  let raf = 0;
  addEventListener(
    'scroll',
    () => {
      if (!raf) raf = requestAnimationFrame(() => ((raf = 0), sweep()));
    },
    { passive: true },
  );
  const timer = window.setInterval(() => {
    let left = 0;
    for (const el of targets) {
      if (el.classList.contains(IN)) continue;
      left++;
      if (inView(el) && el.getBoundingClientRect().top < innerHeight * 0.9) el.classList.add(IN);
    }
    if (!left) window.clearInterval(timer);
  }, 2000);

  // Never leave content hidden for printing.
  addEventListener('beforeprint', () => {
    for (const el of targets) el.classList.add(IN);
  });
}
