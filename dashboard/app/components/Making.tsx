"use client";
import { useEffect, useRef, useState } from "react";
import type { createFlow } from "../lib/flow";
import { badReadings, journey, monitorCount, STAGES, totalReadings } from "../lib/journey";

const SPECKS = 8000;
const n = (v: number) => v.toLocaleString("en-US");
const q = journey.quality;
const other = badReadings - (q["missing placeholder"] ?? 0) - (q["stuck sensor"] ?? 0);

const STEPS = [
  {
    title: `${n(totalReadings)} readings arrive`,
    text: `They come from ${monitorCount} monitors, one number an hour. Python copies them from the OpenAQ archive, along with the weather. Each speck here is about ${Math.round(totalReadings / SPECKS)} readings, rising from the monitor that sent them: Islamabad on the left, Lahore on the right.`,
    tools: "Python, OpenAQ, Open-Meteo",
  },
  {
    title: `${n(badReadings)} turn out not to be real`,
    text: `${n(q["missing placeholder"] ?? 0)} are −999, written when a measurement was missing. ${n(q["stuck sensor"] ?? 0)} come from a sensor stuck on one value, and ${n(other)} are impossible. They fall out of the sums but are never deleted, so they can be counted.`,
    tools: "SQL, dbt, DuckDB",
  },
  {
    title: "24 hours become one day",
    text: `A monitor’s day counts only with at least 18 good hours: ${n(journey.usable_monitor_days)} of ${n(journey.monitor_days)} do. Then the middle monitor speaks for the city, so one faulty sensor cannot move it. If any data test fails here, nothing new is published.`,
    tools: "dbt tests, pytest",
  },
  {
    title: `${n(journey.city_days)} finished days become this page`,
    text: "The specks settle into Lahore’s spiral, the one you spun above. Every morning at 08:17 in Pakistan the whole journey runs again on its own, and the page updates.",
    tools: "GitHub Actions, Next.js, Three.js, D3",
  },
];

/** How the project works, told by following its own data. Scrolling moves the specks along. */
export function Making() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const steps = useRef<HTMLOListElement>(null);
  const [near, setNear] = useState(false);
  const [plain, setPlain] = useState(false);

  // Start only when the reader gets close: most of the page does not need this.
  useEffect(() => {
    if (!steps.current) return;
    const sight = new IntersectionObserver(([e]) => { if (e.isIntersecting) setNear(true); }, { rootMargin: "100% 0px" });
    sight.observe(steps.current);
    return () => sight.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    let gone = false, flow: ReturnType<typeof createFlow> | null = null;
    const follow = () => {
      const items = [...(steps.current?.children ?? [])].map((el) => el.getBoundingClientRect());
      if (!items.length || !flow) return;
      const line = window.innerHeight * 0.55;
      // Which step's middle is at the reading line, with fractions in between
      const middles = items.map((r) => r.top + r.height / 2);
      let stage = 0;
      for (let i = 0; i < STAGES - 1; i++) {
        stage += Math.min(Math.max((line - middles[i]) / (middles[i + 1] - middles[i]), 0), 1);
      }
      // Hold each scene while its words are being read, and move in between.
      const whole = Math.floor(stage), t = Math.min(Math.max((stage - whole - 0.25) / 0.5, 0), 1);
      flow.setStage(whole + t);
    };
    import("../lib/flow").then(({ createFlow }) => {
      if (gone || !canvas.current) return;
      flow = createFlow(canvas.current, SPECKS, window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      follow();
    }).catch(() => { if (!gone) setPlain(true); });
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", follow);
    return () => {
      gone = true;
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", follow);
      flow?.dispose();
    };
  }, [near]);

  return (
    <section className={`making${plain ? " plain" : ""}`} aria-labelledby="making-title">
      <div className="wrap"><h2 id="making-title">How this page is made, every morning</h2></div>
      <div className="track-area">
        {!plain && <div className="pinned"><canvas ref={canvas} aria-hidden="true" /></div>}
        <ol ref={steps} className="wrap steps">
          {STEPS.map((s) => (
            <li key={s.title}>
              <div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
                <p className="tools">{s.tools}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
