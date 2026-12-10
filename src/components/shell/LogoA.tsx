import { A_SHARDS } from '../intro/a-shards';

/** Stencil "A" mark in a circle: the same shards the intro assembles. */
export default function LogoA({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <circle cx="20" cy="20" r="19" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
      <g transform="translate(8.5 8.5) scale(0.23)" fill="currentColor">
        {A_SHARDS.map((points, i) => (
          <polygon key={i} points={points} />
        ))}
      </g>
    </svg>
  );
}
