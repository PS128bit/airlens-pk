type Year = { year: number; count: number; total: number; percent: number };
const R = 52;

/** One ring per year, filled as far as that year's usable days. */
export function Rings({ years }: { years: Year[] }) {
  const lowest = Math.min(...years.map((y) => y.percent));
  return (
    <ul className="rings">
      {years.map((y) => (
        <li key={y.year} className={y.percent === lowest ? "low" : undefined}>
          <svg viewBox="0 0 128 128" aria-hidden="true">
            <circle cx={64} cy={64} r={R} className="rail" />
            <circle cx={64} cy={64} r={R} className="arc" pathLength={100} strokeDasharray={`${y.percent} 100`} transform="rotate(-90 64 64)" />
          </svg>
          <b>{y.percent}%</b>
          <span>{y.year}</span>
          <small>{y.count} of {y.total} days</small>
        </li>
      ))}
    </ul>
  );
}
