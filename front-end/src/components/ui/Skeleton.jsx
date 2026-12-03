export function Skeleton({ width = '100%', height = 14, radius, className = '' }) {
  return (
    <span
      className={`skeleton ${className}`}
      style={{ width, height, borderRadius: radius }}
      aria-hidden="true"
    />
  );
}

export function SkeletonRows({ rows = 4, columns = 5 }) {
  return (
    <div className="skeleton-rows" role="status" aria-label="Chargement…">
      {Array.from({ length: rows }, (_, r) => (
        <div className="skeleton-rows__row" key={r}>
          {Array.from({ length: columns }, (_, c) => (
            <Skeleton key={c} width={`${55 + ((r + c) * 13) % 40}%`} />
          ))}
        </div>
      ))}
    </div>
  );
}
