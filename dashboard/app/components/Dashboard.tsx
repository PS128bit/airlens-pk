"use client";
import { group, max, mean } from "d3-array";
import { useCallback, useState } from "react";
import { allDays, CITIES, type City, cityComparison, days, formatDate, keyFigures, MONTHS, season, seasonName, usableByYear } from "../lib/air";
import { Calendar } from "./Calendar";
import { Compare } from "./Compare";
import { Making } from "./Making";
import { Rings } from "./Rings";
import { Rooftop } from "./Rooftop";
import { Spiral } from "./Spiral";
import { Spread } from "./Spread";
import { Table } from "./Table";

const round = (v: number | undefined) => Math.round(v ?? 0);

export function Dashboard() {
  const [city, setCity] = useState<City>("Lahore");
  const [flat, setFlat] = useState(false); // no 3D support on this device
  const goFlat = useCallback(() => setFlat(true), []);
  const f = keyFigures(city);
  const years = usableByYear(city);
  const seasons = [...group(allDays(city).filter((d) => d.date >= "2019-07-01"), (d) => season(d.date).start)];
  const months = [...group(days(city, "community"), (d) => d.date.slice(0, 7))];
  const compare = cityComparison();
  const widest = compare.reduce((a, b) => (b.Lahore / b.Islamabad > a.Lahore / a.Islamabad ? b : a));

  const always = compare.every((r) => r.Lahore > r.Islamabad);

  return (
    <>
      <Rooftop city={city}>
          <div className="bar">
            <span className="name">AirLens PK</span>
            <fieldset>
              <legend className="hidden">City</legend>
              {CITIES.map((c) => (
                <label key={c}>
                  <input type="radio" name="city" value={c} checked={city === c} onChange={() => setCity(c)} />
                  <span>{c}</span>
                </label>
              ))}
            </fieldset>
          </div>
      </Rooftop>

      <section className="days">
        <div className="wrap">
          <h2>{city}’s air, day by day, since 2019</h2>
          <p className="lead">
            {flat ? "Each stripe below is one day of PM2.5, the fine dust that reaches deep into the lungs."
              : "Each column is one day of PM2.5, the fine dust that reaches deep into the lungs. A year is one turn, so every winter rises on the same side. Drag to spin it."}
          </p>
        </div>
        {!flat && <Spiral city={city} onUnsupported={goFlat} />}
      </section>

      <main>
        <section className="wrap figures" aria-label="Key figures">
          <div><b>{f.percentOverWho}%</b><p>of days with a usable reading were above the WHO guideline for a single day.</p></div>
          <div><b>{f.usablePercent}%</b><p>of days had a usable reading while the US monitor ran, from May 2019 to March 2025.</p></div>
          <div><b>{f.spread.toFixed(1)}×</b><p>is the typical gap between the highest and lowest monitor on a smog-season day.</p></div>
        </section>

        <section className="wrap">
          <h2>The same days laid flat show what is missing</h2>
          <p>
            One stripe is one day, or one week on a small screen. The bright bands every winter are the smog, and the gaps are
            days when no monitor gave a usable reading.
          </p>
          <Calendar city={city} />
          <Table columns={["July to June", "Usable days", "Average", "Worst day"]}
            rows={seasons.map(([s, d]) => [seasonName(s), d.length, round(mean(d, (v) => v.pm25)), max(d, (v) => v.pm25) ?? 0])} />
        </section>

        <section className="wrap">
          <h2>In {f.worstYear.year}, the US monitor gave a usable reading on only {f.worstYear.percent}% of days</h2>
          <p>
            It wrote −999 whenever a measurement was missing. Averaging the file without removing those would make the air look
            far cleaner than it was. Here a day counts only if it has at least 18 valid hours.
          </p>
          <Rings years={years} />
        </section>

        <section className="wrap">
          <h2>On a typical smog-season day, {city}’s highest monitor reads {f.spread.toFixed(1)} times its lowest</h2>
          <p>
            Community monitors took over in May 2025. The line is the middle monitor and the shaded area runs from the lowest to
            the highest. Some of that spread is real, because streets differ, and some may come from the low-cost sensors.
            More monitors joined in November 2025, which also widens it.
          </p>
          <Spread city={city} />
          <Table columns={["Month", "Usable days", "Median", "Lowest monitor", "Highest monitor", "Monitors a day"]}
            rows={months.map(([m, d]) => [`${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`, d.length, round(mean(d, (v) => v.pm25)),
              round(mean(d, (v) => v.lowest)), round(mean(d, (v) => v.highest)), round(mean(d, (v) => v.monitors))])} />
        </section>

        <section className="wrap">
          <h2>{always ? "Lahore is worse than Islamabad in every month" : "Lahore is usually worse than Islamabad"}, and most of all in {long(widest.month)}</h2>
          <p>
            Averages of the community monitors since May 2025, using only days when both cities have a reading. “Islamabad”
            includes nearby Rawalpindi.
          </p>
          <Compare />
          <Table columns={["Month", "Lahore", "Islamabad", "Shared days"]}
            rows={compare.map((r) => [r.month, r.Lahore, r.Islamabad, r.days])} />
        </section>

        <Making />
      </main>

      <footer>
        <div className="wrap">
          <h2>What these numbers can’t tell you</h2>
          <ul>
            <li>Whether the air improved after 2025. The US and community monitors are different instruments in different places, so a change between them may not be a change in the air.</li>
            <li>The exact level at a community monitor. These are low-cost sensors, and they are not corrected for humidity.</li>
            <li>What the air is like right now. The latest usable day is {formatDate(f.latest.date)}, from {f.latest.monitors} monitor{f.latest.monitors === 1 ? "" : "s"} in {city}.</li>
          </ul>
          <p>
            Readings from <a href="https://openaq.org">OpenAQ</a> and its original providers. Guideline from
            the <a href="https://www.who.int/publications/i/item/9789240034228">WHO, 2021</a>. Built by Muhammad Anas.
          </p>
        </div>
      </footer>
    </>
  );
}

function long(month: string) {
  const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return names[MONTHS.indexOf(month)];
}
