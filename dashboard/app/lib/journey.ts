import raw from "../../data/air.json";
import { allDays, dayNumber } from "./air";
import { FIRST, HEIGHT_PER_UNIT, place } from "./spiral";
import { random } from "./town";

export const journey = raw.journey as unknown as {
  quality: Record<string, number>;
  monitor_days: number;
  usable_monitor_days: number;
  city_days: number;
  sources: Record<string, [number, number, number][]>;
};

export const totalReadings = Object.values(journey.quality).reduce((a, b) => a + b, 0);
export const badReadings = totalReadings - (journey.quality.valid ?? 0);
export const monitorCount = Object.values(journey.sources).flat().length;

export const STAGES = 4;

/**
 * Where every speck stands at each stage: over its monitor, sorted, stacked into days, and on
 * the finished spiral. Specks are shared out in proportion to the real counts.
 */
export function speckPlaces(count: number) {
  const rng = random(2026);
  const jitter = (size: number) => (rng() + rng() + rng() - 1.5) * size;
  const stages = Array.from({ length: STAGES }, () => new Float32Array(count * 3));
  const level = new Float32Array(count), bad = new Float32Array(count), seed = new Float32Array(count);

  // 1. Over the monitor it came from. Each city is a small map, with north at the back.
  const spots = Object.entries(journey.sources).flatMap(([city, list]) => {
    const lat = list.reduce((s, p) => s + p[0], 0) / list.length, lon = list.reduce((s, p) => s + p[1], 0) / list.length;
    const side = city === "Lahore" ? 5 : -6.5;
    return list.map(([a, b, readings]) => ({ x: side + (b - lon) * 24, z: -(a - lat) * 28, readings }));
  });
  const running: number[] = [];
  spots.reduce((sum, s) => { running.push(sum + s.readings); return sum + s.readings; }, 0);

  const good = Math.round(count * (1 - badReadings / totalReadings));
  const side = Math.ceil(Math.sqrt(good * 1.9)), deep = Math.ceil(good / side);
  const towers = Math.floor(good / 24), across = Math.ceil(Math.sqrt(towers * 2.2)), back = Math.ceil(towers / across);
  const finished = allDays("Lahore").filter((d) => dayNumber(d.date) >= FIRST);

  for (let i = 0; i < count; i++) {
    const at = i * 3;
    const pick = rng() * totalReadings;
    const spot = spots[Math.min(running.findIndex((r) => r >= pick), spots.length - 1)] ?? spots[0];
    const up = rng();
    stages[0].set([spot.x + jitter(0.2 + up * 0.5), up * 5.2, spot.z + jitter(0.2 + up * 0.5)], at);
    seed[i] = rng();

    if (i >= good) {
      // Bad readings drop out and stay on the floor, still counted.
      bad[i] = 1;
      const x = jitter(11), z = jitter(6);
      stages[1].set([x, -2.6, z], at);
      stages[2].set([x, -2.6, z], at);
      stages[3].set([x * 0.32, -2.6, z * 0.5], at);
      continue;
    }
    // 2. Sorted into one even sheet
    stages[1].set([((i % side) / side - 0.5) * 21, 1.6, (Math.floor(i / side) / deep - 0.5) * 11], at);
    // 3. Twenty-four hours stacked into each day
    const tower = Math.min(Math.floor(i / 24), towers - 1), hour = i % 24;
    stages[2].set([((tower % across) / (across - 1) - 0.5) * 21, hour * 0.17, (Math.floor(tower / across) / Math.max(back - 1, 1) - 0.5) * 11], at);
    // 4. The spiral above, one real day for each speck
    const day = finished[Math.floor(rng() * finished.length)];
    const p = place(dayNumber(day.date)), high = rng() * day.pm25;
    stages[3].set([p.x + jitter(0.12), high * HEIGHT_PER_UNIT, p.z + jitter(0.12)], at);
    level[i] = high;
  }
  return { stages, level, bad, seed };
}
