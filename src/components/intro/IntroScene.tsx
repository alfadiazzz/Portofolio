import { A_SHARDS } from './a-shards';
import './intro.css';

export interface IntroSceneProps {
  skipLabel: string;
  label: string;
  onSkip(): void;
}

/**
 * Static markup of the intro overlay. Rendered on the server so the opening (a thin line that opens
 * into the letter A, done in CSS) runs while JavaScript loads; IntroStrip then draws the pictures
 * on the canvas and moves the letter.
 */
export default function IntroScene({ skipLabel, label, onSkip }: IntroSceneProps) {
  return (
    <div className="intro-overlay" data-intro role="dialog" aria-modal="true" aria-label={label}>
      <div className="intro-bg" data-intro-bg />
      <canvas className="intro-canvas" data-intro-canvas aria-hidden="true" />
      <div className="intro-line" aria-hidden="true" />
      <div className="intro-mark" data-intro-mark aria-hidden="true">
        {/* the opening clips this plain box, not SVG content: Safari repaints that reliably */}
        <div className="intro-open">
          <svg viewBox="15 4 70 92" focusable="false">
            {A_SHARDS.map((points, i) => (
              <polygon key={i} points={points} />
            ))}
          </svg>
        </div>
      </div>
      <button type="button" className="intro-skip" onClick={onSkip}>
        {skipLabel}
      </button>
    </div>
  );
}
