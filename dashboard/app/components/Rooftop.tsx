"use client";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { type City, monthlyLevels, visibilityKm, WHO_DAILY } from "../lib/air";
import type { createView } from "../lib/pov";
import { MonthWheel } from "./MonthWheel";

const LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const FIRST = 2019 * 12 + 5; // June 2019, the first full month

const distance = (km: number) => (km < 1 ? `${Math.round(km * 10) * 100} metres` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`);

/** The town from a rooftop, in the air of the chosen month. */
export function Rooftop({ city, children }: { city: City; children: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<ReturnType<typeof createView> | null>(null);
  const levels = useMemo(() => monthlyLevels(city), [city]);
  const last = Math.max(...levels.keys());
  const [chosen, setChosen] = useState(last);
  const [ready, setReady] = useState(false);
  const month = levels.get(chosen);
  const now = useRef({ city, pm25: month?.pm25 ?? 100 });

  useEffect(() => {
    now.current = { city, pm25: month?.pm25 ?? now.current.pm25 };
    view.current?.setCity(city);
    if (month) view.current?.setLevel(month.pm25);
  }, [city, month]);

  useEffect(() => {
    let gone = false;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    import("../lib/pov").then(({ createView }) => {
      if (gone || !canvas.current) return;
      view.current = createView(canvas.current, now.current.city, now.current.pm25, calm);
      setReady(true);
    }).catch(() => { /* No 3D support: the plain sky behind the canvas and the wheel still work. */ });
    return () => { gone = true; view.current?.dispose(); view.current = null; };
  }, []);

  const name = `${LONG[chosen % 12]} ${Math.floor(chosen / 12)}`;
  const far = month && distance(visibilityKm(month.pm25));
  return (
    <section className="pov" aria-label="View from a rooftop">
      <canvas ref={canvas} className={`${ready ? "ready" : ""}${month ? "" : " blind"}`} role="img"
        aria-label={month ? `A drawn view over ${city} from a rooftop in ${name}, with buildings fading out at about ${far}.` : `No view of ${city} for ${name}.`} />
      <div className="wrap over">
        {children}
        <div className="scene-text" aria-live="polite">
          <h1>{city}, {name}</h1>
          {month ? (
            <>
              <p className="far">You could see about <b>{far}</b></p>
              <p>A typical day had {month.pm25} µg/m³ of PM2.5{month.pm25 > WHO_DAILY * 1.5 ? `, ${Math.round(month.pm25 / WHO_DAILY)} times the WHO guideline for a day` : ""}.</p>
            </>
          ) : (
            <p className="far">Too few usable readings to show this month</p>
          )}
          <p className="small">A drawn scene, not a photo. The haze is an estimate from that month’s readings.</p>
        </div>
        <MonthWheel levels={levels} value={chosen} first={FIRST} last={last} onChange={setChosen}
          label={`${name}, ${month ? `${month.pm25} micrograms per cubic metre` : "too few usable readings"}`} />
      </div>
    </section>
  );
}
