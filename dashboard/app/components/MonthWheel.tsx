"use client";
import { type PointerEvent, useRef } from "react";
import { type Month, MONTHS } from "../lib/air";
import { colour } from "../lib/scale";

const R = 188, HOLE = 96, SIZE = 420, C = SIZE / 2, GAP = 1.6;

const polar = (degrees: number, r: number) => {
  const a = ((degrees - 90) * Math.PI) / 180;
  return [C + Math.cos(a) * r, C + Math.sin(a) * r];
};
function slice(i: number, r0: number, r1: number) {
  const a = i * 30 - 15 + GAP / 2, b = i * 30 + 15 - GAP / 2;
  const [x0, y0] = polar(a, r1), [x1, y1] = polar(b, r1), [x2, y2] = polar(b, r0), [x3, y3] = polar(a, r0);
  return `M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}z`;
}

type Props = { levels: Map<number, Month>; value: number; first: number; last: number; label: string; onChange: (index: number) => void };

/** Twelve months in a ring. Drag round it to move through time: passing December goes into the next year. */
export function MonthWheel({ levels, value, first, last, label, onChange }: Props) {
  const ring = useRef<SVGSVGElement>(null);
  const year = Math.floor(value / 12), month = value % 12;
  const clamp = (i: number) => Math.min(Math.max(i, first), last);

  const under = (e: PointerEvent) => {
    const box = ring.current!.getBoundingClientRect();
    const x = e.clientX - box.left - box.width / 2, y = e.clientY - box.top - box.height / 2;
    return { month: Math.round(((Math.atan2(x, -y) * 180) / Math.PI + 360) / 30) % 12, far: Math.hypot(x, y) / (box.width / SIZE) };
  };

  return (
    <div className="wheel">
      <svg ref={ring} viewBox={`0 0 ${SIZE} ${SIZE}`} role="slider" tabIndex={0} aria-label="Month"
        aria-valuemin={first} aria-valuemax={last} aria-valuenow={value} aria-valuetext={label}
        onPointerDown={(e) => {
          const at = under(e);
          if (at.far < HOLE) return;
          e.preventDefault(); // no text selection while dragging
          e.currentTarget.setPointerCapture(e.pointerId);
          onChange(clamp(year * 12 + at.month));
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const at = under(e);
          if (at.far < 30) return; // too close to the middle to mean a direction
          // The shorter way round, so December to January is one step and not eleven back.
          const step = ((at.month - month + 18) % 12) - 6;
          if (step) onChange(clamp(value + step));
        }}
        onKeyDown={(e) => {
          const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key];
          const to = by ? value + by : { Home: first, End: last }[e.key];
          if (to === undefined) return;
          e.preventDefault();
          onChange(clamp(to));
        }}>
        {MONTHS.map((name, i) => {
          const index = year * 12 + i, level = levels.get(index), chosen = i === month;
          const [tx, ty] = polar(i * 30, 158), [px, py] = polar(i * 30, 123);
          return (
            <g key={name} className={`slot${chosen ? " chosen" : ""}${index < first || index > last ? " closed" : ""}`}>
              <path d={slice(i, HOLE + 4, chosen ? R + 14 : R)} />
              {chosen && <path d={slice(i, R + 18, R + 22)} className="mark" style={{ fill: level ? colour(level.pm25) : undefined }} />}
              {level
                ? <circle cx={px} cy={py} r={3 + Math.sqrt(level.pm25) * 0.72} fill={colour(level.pm25)} />
                : <path d={`M${px - 5} ${py}h10`} className="none" />}
              <text x={tx} y={ty + 6} textAnchor="middle">{name}</text>
            </g>
          );
        })}
      </svg>
      <div className="hub">
        <button type="button" aria-label="One year back" disabled={value - 12 < first} onClick={() => onChange(clamp(value - 12))}>‹</button>
        <strong>{year}</strong>
        <button type="button" aria-label="One year on" disabled={value + 12 > last} onClick={() => onChange(clamp(value + 12))}>›</button>
        <span>{levels.get(value) ? <><b>{levels.get(value)!.pm25}</b> µg/m³</> : "No data"}</span>
      </div>
    </div>
  );
}
