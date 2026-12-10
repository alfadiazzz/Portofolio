import { A_COUNTER, A_SHARDS, A_ZOOM_ORIGIN } from './a-shards';
import './intro.css';

/* The letter (100-unit box) is drawn at 48 % of the overlay's 100-unit viewBox, centred. */
const PLACE = 'translate(26 26) scale(0.48)';
const { x: OX, y: OY } = A_ZOOM_ORIGIN;
export const placeAt = (k: number) => `${PLACE} translate(${OX} ${OY}) scale(${k}) translate(${-OX} ${-OY})`;

/** Zoom of the letter when the shards first appear. */
export const ZOOM_START = 0.82;
/** Band of the letter visible when the shards first appear (crossbar height, like the reference). */
export const BAND_START = { y: 45, height: 7 };
/** Horizontal offset each shard slides in from (mirrored by the CSS first frame in intro.css). */
export const SHARD_SHIFT = [-7, 2, 7];

export interface IntroSceneProps {
  skipLabel: string;
  label: string;
  photoSrc: string;
  showPhoto: boolean;
  onSkip(): void;
}

/**
 * Static markup of the intro overlay, without GSAP. Rendered on the server so the first frame
 * (shards sliding in, done in CSS) shows while JavaScript loads; IntroA animates it afterwards.
 */
export default function IntroScene({ skipLabel, label, photoSrc, showPhoto, onSkip }: IntroSceneProps) {
  return (
    <div className="intro-overlay" data-intro role="dialog" aria-modal="true" aria-label={label}>
      {showPhoto && <img className="intro-photo" src={photoSrc} alt="" decoding="async" />}
      <svg className="intro-svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <mask id="intro-counter" maskUnits="userSpaceOnUse" x="-5000" y="-5000" width="10000" height="10000">
            <rect x="-5000" y="-5000" width="10000" height="10000" fill="#fff" />
            <g data-intro-hole transform={placeAt(ZOOM_START)}>
              <polygon data-intro-hole-fill points={A_COUNTER} fill="#000" fillOpacity="0" />
            </g>
          </mask>
          <clipPath id="intro-band" clipPathUnits="userSpaceOnUse">
            <rect data-intro-band x="-10" y={BAND_START.y} width="120" height={BAND_START.height} />
          </clipPath>
        </defs>
        <rect x="-5000" y="-5000" width="10000" height="10000" fill="#fff" mask="url(#intro-counter)" />
        <g data-intro-letter transform={placeAt(ZOOM_START)}>
          <g clipPath="url(#intro-band)">
            {A_SHARDS.map((points, i) => (
              <polygon key={i} data-shard={i} points={points} fill="#000" />
            ))}
          </g>
        </g>
      </svg>
      <button type="button" className="intro-skip" onClick={onSkip}>
        {skipLabel}
      </button>
    </div>
  );
}
