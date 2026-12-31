"use client";
import { max } from "d3-array";
import { scaleLinear } from "d3-scale";
import { cityComparison } from "../lib/air";
import { useWidth } from "./useWidth";

const ROW = 34;
const TOP = 24;

export function Compare() {
  const rows = cityComparison();
  const [box, width] = useWidth(1100);
  const x = scaleLinear([0, max(rows, (r) => Math.max(r.Lahore, r.Islamabad)) ?? 1], [48, width - 44]).nice();
  return (
    <figure>
      <div ref={box} className="chart">
        <svg width={width} height={TOP + ROW * rows.length} role="img" aria-label="Average PM2.5 by month in Lahore and Islamabad">
          {x.ticks(width < 600 ? 4 : 6).map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={TOP - 4} y2={TOP + ROW * rows.length} className="grid" />
              <text x={x(t)} y={12} textAnchor="middle" className="tick">{t}</text>
            </g>
          ))}
          {rows.map((r, i) => {
            const y = TOP + ROW * (i + 0.5);
            return (
              <g key={r.month} className="pair">
                <title>{`${r.month}: Lahore ${r.Lahore}, Islamabad ${r.Islamabad} µg/m³ over ${r.days} shared days`}</title>
                <rect x={0} y={y - ROW / 2} width={width} height={ROW} fill="transparent" />
                <text x={0} y={y + 4} className="rowname">{r.month}</text>
                <line x1={x(r.Islamabad)} x2={x(r.Lahore)} y1={y} y2={y} className="link" />
                <circle cx={x(r.Islamabad)} cy={y} r={6} className="isb" />
                <circle cx={x(r.Lahore)} cy={y} r={6} className="lhr" />
                <text x={x(Math.min(r.Lahore, r.Islamabad)) - 12} y={y + 4} textAnchor="end" className="value">{Math.min(r.Lahore, r.Islamabad)}</text>
                <text x={x(Math.max(r.Lahore, r.Islamabad)) + 12} y={y + 4} className="value">{Math.max(r.Lahore, r.Islamabad)}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className="legend">
        <span>Average PM2.5, µg/m³</span>
        <span><i className="key-isb" />Islamabad</span>
        <span><i className="key-lhr" />Lahore</span>
      </figcaption>
    </figure>
  );
}
