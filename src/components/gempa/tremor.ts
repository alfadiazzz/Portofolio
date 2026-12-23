import { storyStats, type Quake } from '../../lib/gempa/data';
import { shakeFor } from './motion';

const DECAY = 1.5;
const GAP = 0.75;
const GREAT_GAP = 2.6;
/** Seconds a new quake takes to reach full strength, so the picture is pushed instead of cut. */
const ATTACK = 0.12;

/** Plays the quakes in order, starting with the largest. Time only moves through `step`. */
export function createTremor(story: Quake[]) {
  const first = story.indexOf(storyStats(story).top);
  let index = first;
  let age = 0;
  let before = 0;

  const level = () => {
    const rise = Math.min(1, age / ATTACK);
    return (before * (1 - rise) + shakeFor(story[index].m) * rise) * Math.exp(-DECAY * age);
  };
  const play = (next: number) => {
    before = level();
    index = next;
    age = 0;
  };

  return {
    get quake() {
      return story[index];
    },
    get level() {
      return level();
    },
    step(dt: number) {
      age += dt;
      if (age >= (story[index].m >= 8 ? GREAT_GAP : GAP)) play((index + 1) % story.length);
    },
    restart: () => play(first),
  };
}
