import { A_COUNTER, A_SHARDS, A_ZOOM_ORIGIN } from './a-shards';
import './intro.css';

/* The letter (100-unit box) is drawn at 48 % of the overlay's 100-unit viewBox, centred. */
export const LETTER_SCALE = 0.48;
const LETTER_OFFSET = 26;
const { x: OX, y: OY } = A_ZOOM_ORIGIN;
/** Where the zoom origin (a point on the crossbar) sits on the overlay before the zoom. */
export const ORIGIN_AT_REST = { x: LETTER_OFFSET + LETTER_SCALE * OX, y: LETTER_OFFSET + LETTER_SCALE * OY } as const;

/**
 * Transform of the letter: scaled by `k` around its zoom origin, with that origin placed at
 * (cx, cy) in overlay units. At k = 1 and the rest position this is the letter's resting place.
 */
export const placeAt = (k: number, cx: number = ORIGIN_AT_REST.x, cy: number = ORIGIN_AT_REST.y) =>
  `translate(${cx} ${cy}) scale(${LETTER_SCALE * k}) translate(${-OX} ${-OY})`;

const BIG = { x: -5000, y: -5000, width: 10000, height: 10000 } as const;

export interface IntroSceneProps {
  skipLabel: string;
  label: string;
  onSkip(): void;
}

/**
 * Static markup of the intro overlay, without GSAP. Rendered on the server so the letter build
 * (a thin slab hard-cut in, then opening into the full A, done in CSS with two white covers) runs while JavaScript
 * loads; IntroA then grows the letter.
 *
 * The overlay's white is an SVG rect with the letter cut out of it by a mask, so the live page
 * behind (the real hero, at its final position) shows through the A's legs and crossbar, under a
 * thin dark veil, as the letter grows past the screen; the counter stays white.
 */
export default function IntroScene({ skipLabel, label, onSkip }: IntroSceneProps) {
  const rest = placeAt(1);
  return (
    <div className="intro-overlay" data-intro role="dialog" aria-modal="true" aria-label={label}>
      <svg className="intro-svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <mask id="intro-hole" maskUnits="userSpaceOnUse" {...BIG}>
            <rect {...BIG} fill="#fff" />
            <g data-intro-hole transform={rest}>
              <polygon data-intro-counter points={A_COUNTER} fill="#000" fillOpacity="0" />
              <g data-intro-wash fill="#000" fillOpacity="0">
                {A_SHARDS.map((points, i) => (
                  <polygon key={i} points={points} />
                ))}
              </g>
            </g>
          </mask>
        </defs>
        <rect data-intro-white {...BIG} fill="#fff" mask="url(#intro-hole)" />
        <g data-intro-letter transform={rest}>
          <g className="intro-grow">
            {A_SHARDS.map((points, i) => (
              <polygon key={i} data-shard={i} points={points} fill="#000" fillOpacity="1" />
            ))}
            {/* Two white covers hide the letter and retract to open the slab: plain rendered
                shapes (no animated clipPath, which Safari does not repaint). */}
            <rect className="intro-cover intro-cover-top" x="-10" y="-6" width="120" height="57" fill="#fff" />
            <rect className="intro-cover intro-cover-bottom" x="-10" y="49" width="120" height="57" fill="#fff" />
          </g>
        </g>
      </svg>
      <button type="button" className="intro-skip" onClick={onSkip}>
        {skipLabel}
      </button>
    </div>
  );
}
