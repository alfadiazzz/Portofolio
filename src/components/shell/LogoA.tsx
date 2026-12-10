/** Stencil "A" mark in a circle. Final shard geometry arrives with the intro (Task 6). */
export default function LogoA({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <circle cx="20" cy="20" r="19" fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
      {/* left leg */}
      <path d="M12.5 29.5 L18 10.5 H21.2 L16.6 29.5 Z" fill="currentColor" />
      {/* right leg + stencil gap between crossbar */}
      <path d="M22.2 10.5 H23.4 L29 29.5 H24.4 L22.9 23.4 L21.4 23.4 Z" fill="currentColor" />
    </svg>
  );
}
