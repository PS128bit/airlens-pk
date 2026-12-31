"use client";
import { group, mean } from "d3-array";
import { useMemo, useState } from "react";
import { allDays, type City, type Day, formatDate, fromDayNumber, dayNumber, MONTHS, season, seasonName } from "../lib/air";
import { colour, STEP_NAMES, STEPS } from "../lib/scale";
import { Tip } from "./Tip";
import { useWidth } from "./useWidth";

const FIRST = 2019;
type Cell = { row: number; column: number; pm25: number; date: string; day?: Day; count: number };

export function Calendar({ city }: { city: City }) {
  const [box, width] = useWidth(1100);
  const [at, setAt] = useState<{ row: number; column: number } | null>(null);
  const weekly = width < 760; // a day would be thinner than a pixel on a phone
  const left = weekly ? 58 : 76;
  const step = weekly ? 7 : 1;
  const columns = Math.ceil(366 / step);
  const cellWidth = (width - left) / columns;
  const rowHeight = weekly ? 30 : 38;
  const y0 = 26;

  const { cells, rows } = useMemo(() => {
    const inRange = allDays(city).filter((d) => season(d.date).start >= FIRST);
    const last = Math.max(...inRange.map((d) => season(d.date).start));
    const list: Cell[] = [];
    for (const [start, items] of group(inRange, (d) => season(d.date).start)) {
      for (const [column, some] of group(items, (d) => Math.floor(season(d.date).index / step))) {
        if (weekly && some.length < 4) continue; // too few days to speak for the week
        list.push({
          row: start - FIRST, column, count: some.length,
          pm25: Math.round(mean(some, (d) => d.pm25) ?? 0),
          date: fromDayNumber(dayNumber(`${start}-07-01`) + column * step),
          day: weekly ? undefined : some[0],
        });
      }
    }
    return { cells: list, rows: last - FIRST + 1 };
  }, [city, step, weekly]);

  const lookup = useMemo(() => new Map(cells.map((c) => [`${c.row}/${c.column}`, c])), [cells]);
  const height = y0 + rows * rowHeight;
  const monthStart = (i: number) => season(`2023-${String(((i + 6) % 12) + 1).padStart(2, "0")}-01`).index;
  const newest = Math.max(...cells.filter((c) => c.row === rows - 1).map((c) => c.column));
  const hovered = at && lookup.get(`${at.row}/${at.column}`);
  const atDate = at && fromDayNumber(dayNumber(`${FIRST + at.row}-07-01`) + at.column * step);

  const move = (row: number, column: number) =>
    setAt({ row: Math.min(Math.max(row, 0), rows - 1), column: Math.min(Math.max(column, 0), columns - 1) });

  return (
    <figure>
      <div ref={box} className="chart" onPointerLeave={() => setAt(null)}>
        <svg width={width} height={height} tabIndex={0} role="img"
          aria-label={`PM2.5 in ${city} by ${weekly ? "week" : "day"}, one row per year from July to June. Arrow keys read values.`}
          onBlur={() => setAt(null)}
          onKeyDown={(e) => {
            const go = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
            if (!go) return;
            e.preventDefault();
            const from = at ?? { row: rows - 1, column: newest };
            move(from.row + go[0], from.column + go[1]);
          }}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const x = e.clientX - r.left - left, y = e.clientY - r.top - y0;
            if (x < 0 || y < 0) return setAt(null);
            move(Math.floor(y / rowHeight), Math.floor(x / cellWidth));
          }}>
          {Array.from({ length: 12 }, (_, i) => (!weekly || i % 2 === 0) && (
            <text key={i} x={left + (monthStart(i) / step) * cellWidth} y={14} className="tick">{MONTHS[(i + 6) % 12]}</text>
          ))}
          {Array.from({ length: rows }, (_, row) => (
            <g key={row}>
              <text x={0} y={y0 + row * rowHeight + rowHeight / 2 + 4} className="rowname">{seasonName(FIRST + row)}</text>
              <line x1={left} y1={y0 + (row + 0.5) * rowHeight} y2={y0 + (row + 0.5) * rowHeight} className="empty"
                x2={row === rows - 1 ? left + (newest + 1) * cellWidth : width} />
            </g>
          ))}
          {cells.map((c) => (
            <rect key={`${c.row}/${c.column}`} x={left + c.column * cellWidth} y={y0 + c.row * rowHeight + 3}
              width={weekly ? cellWidth - 1 : cellWidth + 0.3} height={rowHeight - 6} fill={colour(c.pm25)} />
          ))}
          {!weekly && (
            // The US monitors end on 4 March 2025 and community monitors start in late May.
            <text x={left + (season("2025-04-14").index) * cellWidth} y={y0 + 5.5 * rowHeight + 4} textAnchor="middle" className="note">
              monitors change
            </text>
          )}
          {at && <rect x={left + at.column * cellWidth - 1.5} y={y0 + at.row * rowHeight + 1} width={cellWidth + 3}
            height={rowHeight - 2} className="focus" />}
        </svg>
        {at && atDate && (
          <Tip x={left + at.column * cellWidth} y={y0 + at.row * rowHeight} width={width}>
            <strong>{hovered ? `${hovered.pm25} µg/m³` : "No usable reading"}</strong>
            <span>{weekly ? `Week from ${formatDate(atDate)}` : formatDate(atDate)}</span>
            {hovered?.day && <span>{hovered.day.source === "community"
              ? `Median of ${hovered.day.monitors} community monitor${hovered.day.monitors === 1 ? "" : "s"}` : "US diplomatic monitor"}</span>}
          </Tip>
        )}
      </div>
      <figcaption className="legend">
        <span>PM2.5, µg/m³</span>
        {STEPS.map((s, i) => <span key={s}><i style={{ background: s }} />{STEP_NAMES[i]}</span>)}
        <span><i className="gap" />No usable reading</span>
      </figcaption>
    </figure>
  );
}
