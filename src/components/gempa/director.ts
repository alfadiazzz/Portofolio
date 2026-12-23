import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { KEYS, project, type View } from '../../lib/gempa/camera';
import { parseQuakes, placeName, storyStats, yearOf, type Quake, type QuakeFile } from '../../lib/gempa/data';
import type { Locale } from '../../lib/i18n';
import { magnitude, placeLabel, SINCE } from './copy';
import { createRenderer, type Frame } from './gl';
import {
  calmAt, ease, FLOOD, progressRange, sceneAt, sceneIdAt, SCENES, shakeGain, textAt,
  type Mark, type Progress, type SceneId,
} from './timeline';
import { createTremor } from './tremor';

export { sceneAt };

/** After this long without data the still images take over. */
const PATIENCE = 12_000;
/** The backdrop behind the method screen: the story is over and the light goes down. */
const AFTER = { scene: 0, energy: 0, field: 0.5, ember: 0.4 };

type Data = { story: Quake[]; cloud: Quake[]; land: HTMLImageElement };

async function load(signal: AbortSignal): Promise<Data> {
  const land = new Image();
  land.src = '/gempa/land.webp';
  const [file] = await Promise.all([
    fetch('/gempa/quakes.json', { signal }).then((r) => {
      if (!r.ok) throw new Error(`quakes.json: ${r.status}`);
      return r.json() as Promise<QuakeFile>;
    }),
    land.decode(),
  ]);
  return { ...parseQuakes(file), land };
}

/** The site scrolls smoothly by default; putting the reader back must not replay the story on the way. */
const jump = (top: number) => scrollTo({ top, behavior: 'instant' });

/** Runs `change`, which may alter the page's height, and puts the reader back at the same point of the story. */
function keepPlace(root: HTMLElement, change: () => void): void {
  const screens = [...root.querySelectorAll<HTMLElement>('[data-scene]')];
  const middle = innerHeight * 0.45;
  const at = scrollY > 0 ? screens.findLast((s) => s.getBoundingClientRect().top <= middle) : undefined;
  const part = at ? Math.max(0, -at.getBoundingClientRect().top / at.offsetHeight) : 0;
  change();
  if (at) jump(at.getBoundingClientRect().top + scrollY + part * at.offsetHeight);
}

type Playing = { stop: () => void; giveUp: () => void };

function play(root: HTMLElement, onFail: () => void): Playing {
  const find = <T extends Element = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const canvas = find<HTMLCanvasElement>('[data-gempa-canvas]');
  const renderer = createRenderer(canvas);
  if (!renderer) {
    onFail();
    return { stop() {}, giveUp() {} };
  }

  gsap.registerPlugin(ScrollTrigger);
  // `measure` refreshes on every change that matters; a second, delayed refresh would undo its scroll.
  ScrollTrigger.config({ autoRefreshEvents: 'load' });
  const locale = root.dataset.locale as Locale;
  const screens = Object.fromEntries(SCENES.map((id) => [id, find(`[data-scene="${id}"]`)])) as Record<SceneId, HTMLElement>;
  const inners = Object.fromEntries(SCENES.map((id) => [id, screens[id].querySelector<HTMLElement>('.g-inner')!])) as typeof screens;
  const method = find('[data-scene="method"]');
  const methodInner = method.querySelector<HTMLElement>('.g-inner')!;
  const energyText = find('[data-energy-text]');
  const shakeButton = find<HTMLButtonElement>('[data-shake]');
  const now = find('[data-now]');
  const deepestLabel = find('[data-deepest]');
  const scaleLabels = [...root.querySelectorAll<HTMLElement>('[data-km]')];
  const scale = find('.g-scale');
  const probe = find<SVGElement>('.g-defs');

  // Everything the story writes into; the original text comes back when it stops.
  const texts = ['now-mag', 'now-place', 'year', 'count', 'depth'].map((name) => find(`[data-${name}]`));
  const [nowMag, nowPlace, yearText, countText, depthText] = texts;
  const originals = texts.map((el) => el.textContent);
  const write = (el: HTMLElement, text: string) => {
    if (el.textContent !== text) el.textContent = text;
  };

  // ---------------------------------------------------------------- layout

  let vh = 1;
  let view: View = { w: 1, h: 1, f: 1, ex: 1 };
  let kind: 'desktop' | 'phone' = 'desktop';
  let light = false;
  let marks = {} as Record<SceneId, Mark>;
  let methodTop = 0;
  /** Where the dive text sits on its screen, so depth labels can keep clear of it. */
  let diveText: { right: number; top: number } = { right: 0, top: 0 };
  let triggers: Partial<Record<SceneId, ScrollTrigger>> = {};
  let place: { id: SceneId | null; part: number } = { id: 'hero', part: 0 };
  let lastY = -1;
  let dirty = true;

  const screenOf = (id: SceneId | null) => (id ? screens[id] : method);
  const topOf = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;

  function measure() {
    const old = JSON.stringify([marks, methodTop]);
    vh = probe.getBoundingClientRect().height;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    kind = w < 768 ? 'phone' : 'desktop';
    view = { w, h, f: KEYS[kind].f, ex: KEYS[kind].ex };
    renderer!.resize(w, h, devicePixelRatio);
    const small = w < 768 || Math.min(w, h) < 480;
    if (small !== light) {
      light = small;
      feed();
    }

    // Text taller than the screen scrolls like any page until its end shows, and only then holds still.
    for (const id of SCENES) {
      const height = inners[id].offsetHeight;
      const tall = height > (id === 'energy' ? h : vh) + 1;
      screens[id].toggleAttribute('data-tall', tall);
      screens[id].style.minHeight = tall ? `${height + 0.25 * vh}px` : '';
      inners[id].style.top = tall ? `${vh - height}px` : '';
    }
    marks = Object.fromEntries(
      SCENES.map((id) => {
        const top = topOf(screens[id]);
        return [id, { top, hold: top + screens[id].offsetHeight - vh }];
      }),
    ) as typeof marks;
    methodTop = topOf(method);

    const box = inners.dive.getBoundingClientRect();
    const parts = [...inners.dive.querySelectorAll('h2, p')].map((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect();
    });
    diveText = { right: Math.max(...parts.map((r) => r.right)) - box.left, top: Math.min(...parts.map((r) => r.top)) - box.top };

    if (JSON.stringify([marks, methodTop]) !== old) {
      // Refreshing puts back the old scroll position in px, so the reader's place is restored after it.
      ScrollTrigger.refresh();
      if (place.part !== 0 || place.id !== 'hero') {
        const el = screenOf(place.id);
        jump(topOf(el) + place.part * el.offsetHeight);
      }
    }
    dirty = true;
  }

  // ---------------------------------------------------------------- data

  let data: Data | null = null;
  let tremor: ReturnType<typeof createTremor> | null = null;
  let deepest: Quake | null = null;
  let years: number[] = [];
  let arrival = 0;

  function feed() {
    if (data) renderer!.setData({ ...data, cloud: light ? data.cloud.filter((q) => q.m >= 6) : data.cloud });
  }

  const abort = new AbortController();
  const patience = window.setTimeout(() => fail(), PATIENCE);
  load(abort.signal).then(
    (loaded) => {
      if (abort.signal.aborted) return;
      clearTimeout(patience);
      data = loaded;
      tremor = createTremor(loaded.story);
      deepest = storyStats(loaded.story).deepest;
      years = loaded.story.map((q) => yearOf(q.t));
      feed();
      root.dataset.gempaState = 'live';
      shakeButton.hidden = false;
      now.setAttribute('aria-hidden', 'true');
      dirty = true;
    },
    () => fail(),
  );

  // ---------------------------------------------------------------- per frame

  const progress = () =>
    Object.fromEntries(SCENES.map((id) => [id, triggers[id]?.progress ?? 0])) as Progress;

  const show = (el: HTMLElement, opacity: number, shift = 0) => {
    el.style.opacity = opacity.toFixed(3);
    el.style.transform = shift ? `translate3d(0, ${shift.toFixed(1)}px, 0)` : '';
    el.toggleAttribute('data-away', opacity < 0.05);
  };

  function placeScale(frame: Omit<Frame, 'time' | 'shake'>, p: Progress) {
    const strength = screens.dive.hasAttribute('data-tall') ? 0 : ease(0.72, 0.95, p.dive);
    scale.style.opacity = strength.toFixed(3);
    if (!strength || !deepest) return;
    const covers = (x: number, y: number) => x < diveText.right + 12 && y > diveText.top - 12;
    const set = (el: HTMLElement, x: number, y: number) => {
      const fits = y > 12 && y < vh - 12 && x > 0 && x + el.offsetWidth < view.w && !covers(x, y + el.offsetHeight / 2);
      el.style.visibility = fits ? '' : 'hidden';
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translateY(-50%)`;
    };
    const pad = view.w < 768 ? 16 : 32;
    for (const el of scaleLabels)
      set(el, view.w - pad - el.offsetWidth, project(frame.cam, view, 133, -7, Number(el.dataset.km)).y);
    const dot = project(frame.cam, view, deepest.lon, deepest.lat, deepest.d);
    const gap = 14 + dot.scale * 0.1;
    const right = dot.x + gap;
    const roomy = right + deepestLabel.offsetWidth < view.w - pad;
    set(deepestLabel, roomy ? right : dot.x - gap - deepestLabel.offsetWidth, dot.y);
  }

  function showText(y: number, p: Progress) {
    for (const id of SCENES) {
      if (id === 'energy') continue;
      const opacity = textAt(id, y, marks[id], vh);
      // Text settles upwards into place, except in 2004, where nothing moves.
      const entering = y < marks[id].top && id !== 'aceh' && id !== 'hero';
      show(inners[id], opacity, entering ? (1 - opacity) * 0.05 * vh : 0);
    }
    // The stage has the canvas colour, so it can appear at once when the flood is complete.
    const leaving = textAt('energy', Math.max(y, marks.energy.top), marks.energy, vh);
    show(inners.energy, p.energy >= FLOOD ? leaving : 0);
    inners.energy.style.setProperty('--grow', Math.min(1, Math.max(0, (p.energy - FLOOD - 0.04) / 0.46)).toFixed(4));
    energyText.style.opacity = textAt('energy', Math.min(y, marks.energy.top), marks.energy, vh).toFixed(3);
    show(methodInner, ease(marks.energy.hold + 0.36 * vh, marks.energy.hold + 0.66 * vh, y));
  }

  let time = 0;
  let before = 0;
  let raf = 0;

  function frame(stamp: number) {
    raf = requestAnimationFrame(frame);
    // Hidden tabs get no frames; the cap keeps the story from jumping when the tab returns.
    const dt = Math.min(0.1, before ? (stamp - before) / 1000 : 0);
    before = stamp;
    const y = scrollY;
    const moved = y !== lastY || dirty;
    if (moved) ScrollTrigger.update();
    const p = progress();
    const ended = y >= marks.energy.hold;
    const covered = p.energy >= FLOOD && !ended;
    const calm = calmAt(p);
    const gain = shakeGain(p);

    if (tremor && arrival < 1) {
      arrival = Math.min(1, arrival + dt / 0.8);
      dirty = true;
    }
    if (tremor && gain > 0) {
      tremor.step(dt);
      const q = tremor.quake;
      write(nowMag, magnitude(q.m, locale));
      write(nowPlace, `${placeLabel(placeName(q.place ?? '', q.t), locale)}, ${new Date(q.t).getUTCFullYear()}`);
    }

    const running = calm < 1 && !covered && y < methodTop;
    if (!moved && !dirty && !running) return;
    time += dt * (1 - calm);
    const scene = sceneAt(p, kind);
    const picture = { ...scene, view, ...(ended ? AFTER : { scene: scene.scene * arrival }) };
    renderer!.draw({ ...picture, time, shake: tremor ? tremor.level * gain : 0 });
    if (!moved && !dirty) return;

    lastY = y;
    dirty = false;
    root.dataset.gempaScene = sceneIdAt(y, marks, vh);
    const id = y >= methodTop ? null : (SCENES.findLast((s) => y >= marks[s].top) ?? 'hero');
    const [top, height] = id ? [marks[id].top, marks[id].hold + vh - marks[id].top] : [methodTop, method.offsetHeight];
    place = { id, part: (y - top) / height };
    showText(y, p);
    placeScale(picture, p);
    if (years.length) {
      const year = Math.min(2026, Math.floor(scene.year));
      write(yearText, year > SINCE ? `${SINCE}–${year}` : String(SINCE));
      write(countText, String(years.filter((t) => t <= scene.year).length));
    }
    if (deepest) write(depthText, String(Math.round(deepest.d * ease(0.3, 0.9, p.dive))));
  }

  // ---------------------------------------------------------------- lifecycle

  const onShake = () => tremor?.restart();
  const onLost = () => fail();
  // Keyboard focus can land on a link whose text has faded out: bring its screen back.
  const onFocus = (e: FocusEvent) => {
    const id = SCENES.find((s) => inners[s].contains(e.target as Node));
    if (id && inners[id].hasAttribute('data-away')) jump(marks[id].top);
  };
  const resized = new ResizeObserver(measure);

  const stop = () => {
    abort.abort();
    clearTimeout(patience);
    cancelAnimationFrame(raf);
    resized.disconnect();
    removeEventListener('resize', measure);
    canvas.removeEventListener('webglcontextlost', onLost);
    shakeButton.removeEventListener('click', onShake);
    root.removeEventListener('focusin', onFocus);
    for (const id of SCENES) triggers[id]?.kill();
    triggers = {};
    renderer.dispose();
  };
  let failed = false;
  const fail = () => {
    if (failed) return;
    failed = true;
    stop();
    texts.forEach((el, i) => (el.textContent = originals[i]));
    now.removeAttribute('aria-hidden');
    shakeButton.hidden = true;
    delete root.dataset.gempaScene;
    for (const el of [...Object.values(screens), ...Object.values(inners), methodInner, energyText]) {
      for (const name of ['opacity', 'transform', 'top', 'min-height']) el.style.removeProperty(name);
      el.removeAttribute('data-tall');
      el.removeAttribute('data-away');
    }
    onFail();
  };

  measure();
  for (const id of SCENES)
    triggers[id] = ScrollTrigger.create({
      start: () => progressRange(id, marks[id], vh)[0],
      end: () => progressRange(id, marks[id], vh)[1],
    });
  addEventListener('resize', measure);
  for (const el of [canvas, ...Object.values(inners)]) resized.observe(el);
  canvas.addEventListener('webglcontextlost', onLost);
  shakeButton.addEventListener('click', onShake);
  root.addEventListener('focusin', onFocus);
  raf = requestAnimationFrame(frame);
  return { stop, giveUp: fail };
}

/** Turns the static page into the scroll-driven story, or leaves the still images where that cannot work. */
export function mountGempa(root: HTMLElement): () => void {
  root.dataset.gempaReady = '';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let playing: Playing | null = null;
  const setState = (state: 'loading' | 'still') => {
    if (root.dataset.gempaState !== state) keepPlace(root, () => (root.dataset.gempaState = state));
  };
  const start = () => {
    setState('loading');
    playing = play(root, () => setState('still'));
  };
  const onChange = () => {
    if (reduce.matches) playing?.giveUp();
    else start();
  };
  reduce.addEventListener('change', onChange);
  if (!reduce.matches && root.dataset.gempaState !== 'still') start();
  else setState('still');
  return () => {
    reduce.removeEventListener('change', onChange);
    playing?.stop();
  };
}
