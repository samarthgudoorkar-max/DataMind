export function DataMindMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="6" fill="var(--accent)" />
      <rect x="8" y="8" width="6.5" height="6.5" rx="1" fill="var(--accent-contrast)" />
      <rect
        x="17.5"
        y="8"
        width="6.5"
        height="6.5"
        rx="1"
        fill="var(--accent-contrast)"
        fillOpacity="0.45"
      />
      <rect
        x="8"
        y="17.5"
        width="6.5"
        height="6.5"
        rx="1"
        fill="var(--accent-contrast)"
        fillOpacity="0.72"
      />
      <rect x="17.5" y="17.5" width="6.5" height="6.5" rx="1" fill="var(--warm)" />
    </svg>
  );
}
