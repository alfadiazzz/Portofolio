import type { Quake } from '../../lib/gempa/data';
import { MAX_SHAKE, shakeFor } from './motion';

const DECAY = 1.5;
const GAP = 0.75;
const GREAT_GAP = 2.6;
/** Seconds a new push takes to reach full strength, so the picture is moved instead of cut. */
const ATTACK = 0.12;
/** The button's shake. It stands for no quake: a real disaster is not something to replay for fun. */
const JOLT = 1.2;

/** A push of `strength` that decays from `age` 0, coming up from what was left of the one before. */
const pushAt = (strength: number, age: number, before: number) => {
  const rise = Math.min(1, age / ATTACK);
  return (before * (1 - rise) + strength * rise) * Math.exp(-DECAY * age);
};

/** Plays the quakes in order, from the first. Time only moves through `step`. */
export function createTremor(story: Quake[]) {
  let index = 0;
  let age = 0;
  let before = 0;
  let joltAge = Infinity;
  let joltBefore = 0;

  const quakeLevel = () => pushAt(shakeFor(story[index].m), age, before);
  const joltLevel = () => (joltAge === Infinity ? 0 : pushAt(JOLT, joltAge, joltBefore));

  return {
    get quake() {
      return story[index];
    },
    get level() {
      return Math.min(MAX_SHAKE, quakeLevel() + joltLevel());
    },
    step(dt: number) {
      age += dt;
      joltAge += dt;
      if (age < (story[index].m >= 8 ? GREAT_GAP : GAP)) return;
      before = quakeLevel();
      index = (index + 1) % story.length;
      age = 0;
    },
    /** A strong shake on top of whatever is playing; the quakes go on in their order. */
    jolt() {
      joltBefore = joltLevel();
      joltAge = 0;
    },
  };
}
