"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { allDays, type City, type Day, dayNumber, formatDate, fromDayNumber } from "../lib/air";
import { colour, RAMP } from "../lib/scale";
import type { createScene, View } from "../lib/scene";
import { FIRST } from "../lib/spiral";

type Scene = ReturnType<typeof createScene>;
const LEVELS = [15, 100, 200, 400, 600];
const TOP = RAMP[RAMP.length - 1][0];

const LAST = Math.max(...(["Lahore", "Islamabad"] as City[]).flatMap((c) => allDays(c).slice(-1).map((d) => dayNumber(d.date))));
const COUNT = LAST - FIRST + 1;

/** Every day since July 2019 as a column on a spiral. One turn is one year. */
export function Spiral({ city, onUnsupported }: { city: City; onUnsupported: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const names = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const [chosen, setChosen] = useState(COUNT - 1);
  const [hovered, setHovered] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [calm, setCalm] = useState(false);
  const [view, setView] = useState<View>("side");

  const { values, byIndex, worst } = useMemo(() => {
    const values = new Float32Array(COUNT).fill(NaN);
    const byIndex = new Map<number, Day>();
    let worst = 0;
    for (const day of allDays(city)) {
      const i = dayNumber(day.date) - FIRST;
      if (i < 0) continue;
      values[i] = day.pm25;
      byIndex.set(i, day);
      if (!(values[i] <= values[worst])) worst = i;
    }
    return { values, byIndex, worst };
  }, [city]);
  const latest = useRef(values);
  useEffect(() => { latest.current = values; scene.current?.setValues(values); }, [values]);

  useEffect(() => {
    let gone = false;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The 3D code is large, so it loads after the page is readable.
    import("../lib/scene").then(({ createScene }) => {
      if (gone || !canvas.current) return;
      scene.current = createScene(canvas.current, latest.current, still, {
        onHover: setHovered,
        onPlay: (i) => { setChosen(i); if (i === COUNT - 1) setPlaying(false); },
        onLabels: (labels) => labels.forEach((l, i) => {
          const el = names.current?.children[i] as HTMLElement | undefined;
          if (!el) return;
          if (el.textContent !== l.text) { el.textContent = l.text; el.className = l.kind; }
          el.style.transform = `translate(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px) translate(-50%, -50%)`;
          el.style.opacity = l.hidden ? "0" : "1";
        }),
      });
      scene.current.setValues(latest.current);
      setCalm(still);
      setPlaying(!still);
    }).catch(() => { if (!gone) onUnsupported(); });
    return () => { gone = true; scene.current?.dispose(); scene.current = null; };
  }, [onUnsupported]);

  const index = playing ? chosen : hovered ?? chosen;
  useEffect(() => { scene.current?.setPicked(playing ? null : index); }, [index, playing]);

  const day = byIndex.get(index);
  const date = formatDate(fromDayNumber(FIRST + index));
  const choose = (i: number) => { scene.current?.stop(); setPlaying(false); setHovered(null); setChosen(i); };
  const look = (next: View) => { setView(next); scene.current?.setView(next); };

  return (
    <div className="spiral">
      <div className="stage">
        <canvas ref={canvas} role="img" aria-label={`Daily PM2.5 in ${city} since July 2019 as columns on a spiral, one turn a year. Use the day slider below to read values.`} />
        <div ref={names} className="names" aria-hidden="true">{Array.from({ length: 19 }, (_, i) => <span key={i} />)}</div>
      </div>
      <div className="wrap deck">
        <div className="readout">
          <b style={{ color: day ? colour(day.pm25) : undefined }}>{day ? day.pm25 : "–"}</b>
          <span>
            <strong>{date}</strong>
            {day ? `µg/m³ of PM2.5, ${day.source === "community" ? `median of ${day.monitors} monitor${day.monitors === 1 ? "" : "s"}` : "US diplomatic monitor"}` : "No usable reading"}
          </span>
        </div>
        <label className="slider">
          <span className="hidden">Day</span>
          <input type="range" min={0} max={COUNT - 1} value={index} onChange={(e) => choose(Number(e.target.value))}
            aria-valuetext={`${date}: ${day ? `${day.pm25} micrograms per cubic metre` : "no usable reading"}`} />
        </label>
        <div className="buttons">
          {!calm && <button type="button" onClick={() => {
            if (playing) return choose(COUNT - 1);
            setHovered(null); setPlaying(true); scene.current?.play();
          }}>{playing ? "Skip" : "Replay"}</button>}
          <button type="button" onClick={() => choose(worst)}>Worst day</button>
          <button type="button" aria-pressed={view === "above"} onClick={() => look(view === "above" ? "side" : "above")}>From above</button>
        </div>
        <div className="ramp" aria-hidden="true">
          <i style={{ background: `linear-gradient(90deg, ${RAMP.map(([v, c]) => `${c} ${(100 * v) / TOP}%`).join(", ")})` }} />
          {LEVELS.map((l) => <span key={l} style={{ left: `${(100 * l) / TOP}%` }}>{l}</span>)}
        </div>
      </div>
    </div>
  );
}
