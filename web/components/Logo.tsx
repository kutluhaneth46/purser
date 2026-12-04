export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <linearGradient id="pl" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2ef2c8" />
          <stop offset="0.55" stopColor="#ffc93c" />
          <stop offset="1" stopColor="#ff5d73" />
        </linearGradient>
      </defs>
      <rect x="3" y="7" width="34" height="27" rx="8" fill="url(#pl)" />
      <path d="M9 7c0-3 2-5 5-5h12c3 0 5 2 5 5" fill="none" stroke="#ffc93c" strokeWidth="3" strokeLinecap="round" />
      <circle cx="20" cy="20.5" r="6.5" fill="#0a2230" />
      <path d="M17.2 20.6l2 2 3.8-4.2" fill="none" stroke="#2ef2c8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
