"use client";
import { max } from "d3-array";
import { scaleLinear } from "d3-scale";
import { useState } from "react";
import { cityComparison } from "../lib/air";
import { Tip } from "./Tip";
import { useWidth } from "./useWidth";

const TALL = 280;

/** One solid tower: a front, a side and a roof. */
function Tower({ x, base, height, width, name }: { x: number; base: number; height: number; width: number; name: string }) {
  const lean = width * 0.42, up = width * 0.3, top = base - height;
  return (
    <g className={name}>
      <path d={`M${x} ${base}V${top}h${width}V${base}z`} className="front" />
      <path d={`M${x + width} ${base}V${top}l${lean} ${-up}V${base - up}z`} className="side" />
      <path d={`M${x} ${top}l${lean} ${-up}h${width}l${-lean} ${up}z`} className="roof" />
    </g>
  );
}

export function Compare() {
  const rows = cityComparison();
  const [box, width] = useWidth(1100);
  const [at, setAt] = useState<number | null>(null);
  const perLine = width < 700 ? 6 : 12; // two lines of six months on a phone
  const slot = width / perLine;
  const tower = Math.min(slot * 0.31, 30);
  const tall = perLine === 6 ? 190 : TALL;
  const line = tall + 74;
  const y = scaleLinear([0, max(rows, (r) => Math.max(r.Lahore, r.Islamabad)) ?? 1], [0, tall]);
  const spot = (i: number) => ({ x: (i % perLine) * slot, base: Math.floor(i / perLine) * line + tall + 40 });

  return (
    <figure>
      <div ref={box} className="chart" onPointerLeave={() => setAt(null)}>
        <svg width={width} height={line * (rows.length / perLine)} role="img" aria-label="Average PM2.5 by month in Lahore and Islamabad">
          <defs>
            {["lhr", "isb"].map((c) => (
              <linearGradient key={c} id={`tower-${c}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" className={`${c}-top`} /><stop offset="1" className={`${c}-foot`} />
              </linearGradient>
            ))}
          </defs>
          {rows.map((r, i) => {
            const { x, base } = spot(i);
            const left = x + (slot - tower * 2.75) / 2;
            return (
              <g key={r.month} className={at === null || at === i ? "pair" : "pair faded"} onPointerEnter={() => setAt(i)}>
                <rect x={x} y={base - tall - 40} width={slot} height={line} fill="transparent" />
                <Tower x={left} base={base} height={y(r.Lahore)} width={tower} name="lhr" />
                <Tower x={left + tower * 1.33} base={base} height={y(r.Islamabad)} width={tower} name="isb" />
                <text x={left + tower * 0.7} y={base - y(r.Lahore) - tower * 0.3 - 8} textAnchor="middle" className="value">{r.Lahore}</text>
                <text x={x + slot / 2} y={base + 24} textAnchor="middle" className="rowname">{r.month}</text>
              </g>
            );
          })}
        </svg>
        {at !== null && (
          <Tip x={spot(at).x + slot / 2} y={spot(at).base - y(rows[at].Lahore) - 24} width={width}>
            <strong>{rows[at].month}</strong>
            <span>Lahore {rows[at].Lahore} µg/m³</span>
            <span>Islamabad {rows[at].Islamabad} µg/m³</span>
            <span>{rows[at].days} shared days</span>
          </Tip>
        )}
      </div>
      <figcaption className="legend">
        <span>Average PM2.5, µg/m³</span>
        <span><i className="key-lhr" />Lahore</span>
        <span><i className="key-isb" />Islamabad</span>
      </figcaption>
    </figure>
  );
}
