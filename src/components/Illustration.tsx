/** Decorative illustration: an open door with a welcome mat and a key. Hidden from assistive tech. */
export function DoorIllustration({ size = 140 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 160 160" aria-hidden="true" focusable="false" className="illustration">
      <circle cx="80" cy="80" r="76" fill="#efe6d6" />
      <rect x="42" y="30" width="76" height="104" rx="6" fill="#d9c7aa" />
      <rect x="50" y="38" width="60" height="96" rx="3" fill="#fffcf7" />
      <path d="M50 38 L88 46 L88 134 L50 134 Z" fill="#0f5e5c" />
      <circle cx="81" cy="92" r="3" fill="#e9c46a" />
      <rect x="32" y="134" width="96" height="8" rx="4" fill="#b08d57" />
      <rect x="56" y="126" width="48" height="8" rx="2" fill="#c96f4a" />
      <g transform="translate(112 56) rotate(35)">
        <circle cx="0" cy="0" r="8" fill="none" stroke="#e9a23b" strokeWidth="4" />
        <path d="M8 0 H26 M20 0 V6 M25 0 V5" stroke="#e9a23b" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  );
}
