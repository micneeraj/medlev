/** Medlev's mark: a capsule balanced on a small pivot, like a lever. Medicine + leverage.
 *  Deliberately no tick, shield or cross: nothing that reads as a guarantee or a pharmacy. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="19" style={{ fill: "var(--espresso)" }} />
      <g transform="rotate(-18 32 29)">
        <rect x="11" y="21" width="42" height="16" rx="8" style={{ fill: "var(--surface)" }} />
        <path d="M32 21h13a8 8 0 0 1 0 16H32Z" style={{ fill: "var(--ochre)" }} />
      </g>
      <path d="M32 39.5 40.500 52h-17Z" style={{ fill: "var(--surface)", stroke: "var(--surface)" }} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}
