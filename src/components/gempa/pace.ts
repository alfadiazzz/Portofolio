/** Frames after the start that say nothing yet: shaders compile and the map is uploaded in them. */
const WARM_UP = 10;
const WINDOW = 40;
/** Milliseconds. Slower than about 42 frames a second is visible while scrolling. */
const LIMIT = 24;

/** Judges whether frames come too slowly. The median ignores the odd stall, which fewer pixels would not cure. */
export function createPace() {
  let skipped = 0;
  let gaps: number[] = [];
  return {
    /** `gap` is the time since the previous drawn frame, or null when the picture stood still or was hidden. */
    tooSlow(gap: number | null): boolean {
      if (gap === null) return false;
      if (skipped < WARM_UP) {
        skipped++;
        return false;
      }
      gaps.push(gap);
      if (gaps.length < WINDOW) return false;
      const median = gaps.sort((a, b) => a - b)[WINDOW / 2];
      gaps = [];
      return median > LIMIT;
    },
  };
}
