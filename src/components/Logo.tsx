/** The Doorman mark: a simple open door. Decorative; the product name is always shown as text beside it. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false" className="logo-mark">
      <rect width="32" height="32" rx="8" fill="var(--c-accent)" />
      <path d="M10 27V7.5a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 22 7.5V27" fill="var(--c-on-accent-soft, #fbf3e4)" />
      <path d="M7 27h18" stroke="#fbf3e4" strokeWidth="2" strokeLinecap="round" />
      <circle cx="18.5" cy="17" r="1.6" fill="var(--c-accent)" />
    </svg>
  );
}
