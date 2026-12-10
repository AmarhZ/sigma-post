export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <rect width="40" height="40" rx="8" fill="#7DD3FC" />
      <path d="M6 24c4-6 7-6 11 0s7 6 11 0 4-3 6-4" fill="none" stroke="#0B2540" strokeWidth="3" strokeLinecap="round" />
      <circle cx="28" cy="11" r="3" fill="#0B2540" />
    </svg>
  );
}
