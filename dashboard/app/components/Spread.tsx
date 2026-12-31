"use client";
import { max } from "d3-array";
import { scaleLinear } from "d3-scale";
import { area, line } from "d3-shape";
import { useMemo, useState } from "react";
import { type City, dayNumber, days, formatDate, fromDayNumber, MONTHS, WHO_DAILY } from "../lib/air";
import { RAMP } from "../lib/scale";
import { Tip } from "./Tip";
import { useWidth } from "./useWidth";

const HEIGHT = 380;
const M = { top: 16, right: 12, bottom: 28, left: 40 };

export function Spread({ city }: { city: City }) {
  const [box, width] = useWidth(1100);
  const [at, setAt] = useState<number | null>(null);

  // One slot per calendar day, so a missing day breaks the line instead of being bridged.
  const slots = useMemo(() => {
    const list = days(city, "community");
    const byDate = new Map(list.map((d) => [d.date, d]));
    const first = dayNumber(list[0].date), last = dayNumber(list[list.length - 1].date);
    return Array.from({ length: last - first + 1 }, (_, i) => {
      const date = fromDayNumber(first + i);
      return { date, day: byDate.get(date) };
    });
  }, [city]);

  const x = scaleLinear([0, slots.length - 1], [M.left, width - M.right]);
  const y = scaleLinear([0, max(slots, (s) => s.day?.highest) ?? 1], [HEIGHT - M.bottom, M.top]).nice();
  type Slot = (typeof slots)[number];
  const band = area<Slot>().defined((s) => !!s.day).x((_, i) => x(i)).y0((s) => y(s.day!.lowest)).y1((s) => y(s.day!.highest));
  const middle = line<Slot>().defined((s) => !!s.day).x((_, i) => x(i)).y((s) => y(s.day!.pm25));
  const every = width < 700 ? 4 : 2;
  const starts = slots.flatMap((s, i) => (s.date.endsWith("-01") ? [i] : [])).filter((_, i) => i % every === 0);
  const slot = at === null ? null : slots[at];

  return (
    <figure>
      <div ref={box} className="chart" onPointerLeave={() => setAt(null)}>
        <svg width={width} height={HEIGHT} tabIndex={0} role="img" onBlur={() => setAt(null)}
          aria-label={`Lowest, median and highest community monitor in ${city} each day. Left and right arrow keys read values.`}
          onKeyDown={(e) => {
            const go = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
            if (!go) return;
            e.preventDefault();
            setAt(Math.min(Math.max((at ?? slots.length) + go, 0), slots.length - 1));
          }}
          onPointerMove={(e) => {
            const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
            setAt(Math.min(Math.max(Math.round(x.invert(px)), 0), slots.length - 1));
          }}>
          <defs>
            {/* Colour follows the level, as in the 3D view */}
            <linearGradient id="levels" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={y(0)} y2={y(RAMP[RAMP.length - 1][0])}>
              {RAMP.map(([v, c]) => <stop key={v} offset={v / RAMP[RAMP.length - 1][0]} stopColor={c} />)}
            </linearGradient>
          </defs>
          {y.ticks(5).map((t) => (
            <g key={t}>
              <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} className="grid" />
              <text x={M.left - 8} y={y(t) + 4} textAnchor="end" className="tick">{t}</text>
            </g>
          ))}
          {starts.map((i) => (
            <text key={i} x={x(i)} y={HEIGHT - 8} className="tick" textAnchor={x(i) > width - 40 ? "end" : "middle"}>
              {MONTHS[Number(slots[i].date.slice(5, 7)) - 1]} {slots[i].date.slice(2, 4)}
            </text>
          ))}
          <path d={band(slots) ?? ""} className="band-fill" fill="url(#levels)" />
          <path d={middle(slots) ?? ""} className="median" />
          <line x1={M.left} x2={width - M.right} y1={y(WHO_DAILY)} y2={y(WHO_DAILY)} className="who" />
          {at !== null && <line x1={x(at)} x2={x(at)} y1={M.top} y2={HEIGHT - M.bottom} className="cross" />}
          {at !== null && slot?.day && <circle cx={x(at)} cy={y(slot.day.pm25)} r={5} className="dot" />}
        </svg>
        {at !== null && slot && (
          <Tip x={x(at)} y={M.top + 4} width={width}>
            <strong>{slot.day ? `${slot.day.pm25} µg/m³` : "No usable reading"}</strong>
            <span>{formatDate(slot.date)}</span>
            {slot.day && <span>Lowest {slot.day.lowest}, highest {slot.day.highest}, {slot.day.monitors} monitor{slot.day.monitors === 1 ? "" : "s"}</span>}
          </Tip>
        )}
      </div>
      <figcaption className="legend">
        <span>PM2.5, µg/m³</span>
        <span><i className="key-line" />Median monitor</span>
        <span><i className="key-band" />Lowest to highest monitor</span>
        <span><i className="key-who" />WHO guideline for a day ({WHO_DAILY})</span>
      </figcaption>
    </figure>
  );
}
