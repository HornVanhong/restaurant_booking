/* Local decoration only: no external images (NFR-011), and hidden from screen readers. */

export function PlateIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
      <circle cx="24" cy="24" r="13" />
      <circle cx="24" cy="24" r="7" />
      <path d="M5 10v9a3 3 0 0 0 3 3v16M5 10v6m3-6v6m3-6v9a3 3 0 0 1-3 3M42 38V10c-3 2-4 6-4 12h4" />
    </svg>
  );
}
