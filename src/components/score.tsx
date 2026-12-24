export const Star = ({ className = "size-4" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0 text-star`} fill="currentColor" aria-hidden>
    <path d="M12 2.2l3 6.3 6.9.9-5 4.8 1.2 6.8L12 17.7 5.9 21l1.2-6.8-5-4.8 6.9-.9z" />
  </svg>
);

export function Score({ value, className = "" }: { value: number | null; className?: string }) {
  if (!value) return null;
  return (
    <span className={`inline-flex items-center gap-1 font-bold tabular-nums ${className}`}>
      <Star />
      <span className="sr-only">Rated </span>
      {value.toFixed(1)}
    </span>
  );
}
