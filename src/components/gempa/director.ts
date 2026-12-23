import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { fitAbove, KEYS, project, type Path, type View } from '../../lib/gempa/camera';
import { parseQuakes, placeName, storyStats, yearOf, type Quake, type QuakeFile } from '../../lib/gempa/data';
import type { Locale } from '../../lib/i18n';
import { magnitude, placeLabel, SINCE } from './copy';
import { createRenderer, type Frame } from './gl';
import { createPace } from './pace';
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

/** Room on a phone between the lowest dot and the text under it. */
const CLEAR = 40;
/** Where the depth scale stands on the map. */
const SCALE_AT = [133, -7] as const;

/** Set once a phone turns out too slow for the sharper picture, and kept for the rest of the visit. */
let lean = false;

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

/** A point of the story that means the same in the long live layout and in the short still one. */
type Spot = { screen: HTMLElement; part: number };

function spotNow(root: HTMLElement): Spot | null {
  if (scrollY <= 0) return null;
  const middle = innerHeight * 0.45;
  const screen = [...root.querySelectorAll<HTMLElement>('[data-scene]')].findLast((s) => s.getBoundingClientRect().top <= middle);
  return screen ? { screen, part: Math.max(0, -screen.getBoundingClientRect().top / screen.offsetHeight) } : null;
}

const goTo = (spot: Spot | null) => {
  if (spot) jump(spot.screen.getBoundingClientRect().top + scrollY + spot.part * spot.screen.offsetHeight);
};

const MOVING = ['now-mag', 'now-place', 'year', 'count', 'depth'];
const movingTexts = (root: HTMLElement) => MOVING.map((name) => root.querySelector<HTMLElement>(`[data-${name}]`)!);

type Place = { id: SceneId | null; part: number };
/** Kept per page, not per mount: a page that comes back from the browser's cache is mounted again. */
type Memory = { texts: (string | null)[]; place: Place | null; spot: Spot | null };
const memories = new WeakMap<HTMLElement, Memory>();

function memoryOf(root: HTMLElement): Memory {
  let memory = memories.get(root);
  if (!memory) {
    memory = { texts: movingTexts(root).map((el) => el.textContent), place: null, spot: null };
    memories.set(root, memory);
  }
  return memory;
}

/** ScrollTrigger leaves its own scroll behaviour on the page, over the one from the stylesheet. */
function clearScrollBehavior(): void {
  for (const el of [document.documentElement, document.body]) el.style.removeProperty('scroll-behavior');
}

/** It writes the last value one frame after a refresh, so this looks again behind it. */
function afterRefresh(): void {
  clearScrollBehavior();
  requestAnimationFrame(clearScrollBehavior);
}

/** Undoes everything the story wrote into the page. */
function restore(root: HTMLElement): void {
  movingTexts(root).forEach((el, i) => (el.textContent = memoryOf(root).texts[i]!));
  root.querySelector<HTMLElement>('[data-shake]')!.hidden = true;
  delete root.dataset.gempaScene;
  for (const el of root.querySelectorAll<HTMLElement>('[data-scene], .g-inner, [data-energy-text], .g-scale, .g-scale span')) {
    for (const name of ['opacity', 'transform', 'top', 'min-height', 'visibility', '--grow']) el.style.removeProperty(name);
    el.removeAttribute('data-tall');
    el.removeAttribute('data-away');
  }
  clearScrollBehavior();
}

type Playing = { stop: () => Place; giveUp: () => void };

/** `onFail` is called once if the story cannot go on; the page still has to be restored then. */
function play(root: HTMLElement, start: Place | null, onFail: () => void): Playing | null {
  const find = <T extends Element = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const canvas = find<HTMLCanvasElement>('[data-gempa-canvas]');
  const renderer = createRenderer(canvas);
  if (!renderer) {
    onFail();
    return null;
  }

  gsap.registerPlugin(ScrollTrigger);
  // `measure` refreshes on every change that matters; a second, delayed refresh would undo its scroll.
  ScrollTrigger.config({ autoRefreshEvents: 'load' });
  // Stays on after the story stops, because that load refresh can still come. Adding it twice does nothing.
  ScrollTrigger.addEventListener('refresh', afterRefresh);
  const locale = root.dataset.locale as Locale;
  const screens = Object.fromEntries(SCENES.map((id) => [id, find(`[data-scene="${id}"]`)])) as Record<SceneId, HTMLElement>;
  const inners = Object.fromEntries(SCENES.map((id) => [id, screens[id].querySelector<HTMLElement>('.g-inner')!])) as typeof screens;
  const method = find('[data-scene="method"]');
  const methodInner = method.querySelector<HTMLElement>('.g-inner')!;
  const energyText = find('[data-energy-text]');
  const shakeButton = find<HTMLButtonElement>('[data-shake]');
  const deepestLabel = find('[data-deepest]');
  const scaleLabels = [...root.querySelectorAll<HTMLElement>('[data-km]')];
  const scale = find('.g-scale');
  const probe = find<SVGElement>('.g-defs');

  const [nowMag, nowPlace, yearText, countText, depthText] = movingTexts(root);
  const write = (el: HTMLElement, text: string) => {
    if (el.textContent !== text) el.textContent = text;
  };

  // ---------------------------------------------------------------- layout

  let vh = 1;
  let view: View = { w: 1, h: 1, f: 1, ex: 1 };
  let kind: 'desktop' | 'phone' = 'desktop';
  let light = false;
  let path: Path = KEYS.desktop;
  let marks = {} as Record<SceneId, Mark>;
  let methodTop = 0;
  /** Where the dive text sits on its screen, so depth labels can keep clear of it. */
  let diveText: { right: number; top: number } = { right: 0, top: 0 };
  let triggers: Partial<Record<SceneId, ScrollTrigger>> = {};
  let place: Place = start ?? { id: 'hero', part: 0 };
  let lastY = -1;
  let dirty = true;

  const screenOf = (id: SceneId | null) => (id ? screens[id] : method);
  const topOf = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;

  function textBox(id: 'tilt' | 'dive') {
    const box = inners[id].getBoundingClientRect();
    const parts = [...inners[id].querySelectorAll('h2, p')].map((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect();
    });
    return { right: Math.max(...parts.map((r) => r.right)) - box.left, top: Math.min(...parts.map((r) => r.top)) - box.top };
  }

  /**
   * The canvas is as tall as the largest viewport and the texts as the smallest, so only a measurement can
   * tell where the deep quakes would end up behind the words. Upright phones only: elsewhere the text
   * stands beside them.
   */
  function fit() {
    path = KEYS[kind];
    if (kind !== 'phone' || view.w > view.h || !deepest) return;
    const deep = [deepest.lon, deepest.lat, deepest.d] as const;
    path = {
      ...path,
      tilt: fitAbove(path.tilt, view, textBox('tilt').top - CLEAR, [deep]),
      dive: fitAbove(path.dive, view, diveText.top - CLEAR, [deep, [...SCALE_AT, 600]]),
    };
  }

  function measure() {
    const old = JSON.stringify([marks, methodTop]);
    vh = probe.getBoundingClientRect().height;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    kind = w < 768 ? 'phone' : 'desktop';
    view = { w, h, f: KEYS[kind].f, ex: KEYS[kind].ex };
    renderer!.resize(w, h, devicePixelRatio, lean);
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

    diveText = textBox('dive');
    fit();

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
      fit();
      root.dataset.gempaState = 'live';
      shakeButton.hidden = false;
      dirty = true;
    },
    // Leaving the page aborts the download, which is not a failure.
    () => {
      if (!abort.signal.aborted) fail();
    },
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
    let lowestLabel = 0;
    for (const el of scaleLabels) {
      lowestLabel = project(frame.cam, view, ...SCALE_AT, Number(el.dataset.km)).y;
      set(el, view.w - pad - el.offsetWidth, lowestLabel);
    }
    const dot = project(frame.cam, view, deepest.lon, deepest.lat, deepest.d);
    const gap = 14 + dot.scale * 0.1;
    const right = dot.x + gap;
    const roomy = right + deepestLabel.offsetWidth < view.w - pad;
    // On the shortest phones the last depth label comes too close beside the dot, so this one goes under it.
    const tight = right + deepestLabel.offsetWidth > view.w - pad - 60 && Math.abs(lowestLabel - dot.y) < 24;
    if (tight) set(deepestLabel, dot.x - deepestLabel.offsetWidth / 2, dot.y + 20);
    else set(deepestLabel, roomy ? right : dot.x - gap - deepestLabel.offsetWidth, dot.y);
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
  const pace = createPace();
  /** Whether the frame before this one was drawn, so the time between them is the cost of drawing. */
  let drew = false;

  function frame(stamp: number) {
    raf = requestAnimationFrame(frame);
    // Hidden tabs get no frames; the cap keeps the story from jumping when the tab returns.
    const dt = Math.min(0.1, before ? (stamp - before) / 1000 : 0);
    if (data && !lean && pace.tooSlow(drew && before ? stamp - before : null)) {
      lean = true;
      renderer!.resize(view.w, view.h, devicePixelRatio, lean);
      dirty = true;
    }
    before = stamp;
    drew = false;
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
    drew = true;
    time += dt * (1 - calm);
    const scene = sceneAt(p, kind, path);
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

  // The gap across a hidden tab is no frame time.
  const onHide = () => (before = 0);
  const onShake = () => tremor?.jolt();
  const onLost = () => fail();
  // Keyboard focus can land on a link whose text has faded out: bring its screen back.
  const onFocus = (e: FocusEvent) => {
    const target = e.target as HTMLElement;
    const inner = target.closest<HTMLElement>('.g-inner');
    if (!inner?.hasAttribute('data-away')) return;
    const id = SCENES.find((s) => inners[s] === inner);
    jump(id ? marks[id].top : methodTop);
    // The method screen can be taller than the window.
    if (!id) target.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  };
  let resized: ResizeObserver | null = null;

  const stop = () => {
    abort.abort();
    clearTimeout(patience);
    cancelAnimationFrame(raf);
    resized?.disconnect();
    removeEventListener('resize', measure);
    document.removeEventListener('visibilitychange', onHide);
    canvas.removeEventListener('webglcontextlost', onLost);
    shakeButton.removeEventListener('click', onShake);
    root.removeEventListener('focusin', onFocus);
    for (const id of SCENES) triggers[id]?.kill();
    triggers = {};
    renderer.dispose();
    return place;
  };
  let failed = false;
  const fail = () => {
    if (failed) return;
    failed = true;
    stop();
    onFail();
  };

  try {
    measure();
    for (const id of SCENES)
      triggers[id] = ScrollTrigger.create({
        start: () => progressRange(id, marks[id], vh)[0],
        end: () => progressRange(id, marks[id], vh)[1],
      });
    addEventListener('resize', measure);
    resized = new ResizeObserver(measure);
    for (const el of [canvas, ...Object.values(inners)]) resized.observe(el);
    document.addEventListener('visibilitychange', onHide);
    canvas.addEventListener('webglcontextlost', onLost);
    shakeButton.addEventListener('click', onShake);
    root.addEventListener('focusin', onFocus);
    raf = requestAnimationFrame(frame);
  } catch (error) {
    stop();
    throw error;
  }
  return { stop, giveUp: fail };
}

/** The layout of the moving story needs both units; the inline script in Gempa.astro asks the same. */
const fitsBrowser = () => !!window.CSS?.supports?.('height', '1svh') && CSS.supports('width', '1cqw');

/** Turns the static page into the scroll-driven story, or leaves the still images where that cannot work. */
export function mountGempa(root: HTMLElement): () => void {
  const memory = memoryOf(root);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let playing: Playing | null = null;

  // The place is read before anything is undone, since that changes the height of the page.
  const goStill = () => {
    const spot = memory.spot ?? spotNow(root);
    playing = null;
    restore(root);
    root.dataset.gempaState = 'still';
    goTo(spot);
  };
  const start = () => {
    try {
      let place = memory.place;
      if (root.dataset.gempaState === 'still') {
        const spot = spotNow(root);
        root.dataset.gempaState = 'loading';
        goTo(spot);
        if (spot) place = { id: SCENES.find((id) => id === spot.screen.dataset.scene) ?? null, part: spot.part };
      }
      playing = play(root, place, goStill);
    } catch (error) {
      if (import.meta.env.DEV) console.warn('gempa:', error);
      goStill();
    }
  };
  const onChange = () => {
    if (reduce.matches) playing?.giveUp();
    else if (fitsBrowser()) start();
  };

  reduce.addEventListener('change', onChange);
  if (root.dataset.gempaState !== 'still') {
    if (reduce.matches || !fitsBrowser()) goStill();
    else start();
  }
  memory.place = memory.spot = null;
  // Only now is the page in a state worth keeping; until then the inline safety net stays armed.
  root.dataset.gempaReady = '';

  return () => {
    reduce.removeEventListener('change', onChange);
    if (!playing) return;
    memory.spot = spotNow(root);
    memory.place = playing.stop();
    playing = null;
    restore(root);
    // Back to how the page looked before this module ran, so the next mount starts clean.
    root.dataset.gempaState = 'loading';
    delete root.dataset.gempaReady;
  };
}
