"""Write the small JSON file the dashboard reads, from the finished tables."""

import json
from pathlib import Path

import duckdb

from airlens.report import DATABASE

TARGET = Path("dashboard/data/air.json")

DAILY = """
select
    city,
    source_group,
    strftime(reading_date, '%Y-%m-%d') as day,
    cast(round(pm25) as int) as pm25,
    cast(round(pm25_lowest_monitor) as int) as lowest,
    cast(round(pm25_highest_monitor) as int) as highest,
    monitors
from city_daily
order by city, source_group, reading_date
"""

MONITORS = "select city, source_group, count(*) from monitors group by all"

# One [latitude, longitude, readings] per monitor, for the drawing of how the data flows.
SOURCES = """
select m.city, round(m.lat, 3), round(m.lon, 3), count(*)
from stg_readings as r join monitors as m using (location_id)
group by m.location_id, m.city, m.lat, m.lon
order by m.city, m.location_id
"""


def journey(db):
    """Count what is left after each step, from raw reading to finished day."""
    days, usable = db.execute("select count(*), count(*) filter (where is_usable) from monitor_daily").fetchone()
    sources = {}
    for city, *source in db.execute(SOURCES).fetchall():
        sources.setdefault(city, []).append(source)
    return {
        "quality": dict(db.execute("select quality, count(*) from stg_readings group by quality").fetchall()),
        "monitor_days": days,
        "usable_monitor_days": usable,
        "city_days": db.execute("select count(*) from city_daily").fetchone()[0],
        "sources": sources,
    }


def build(db):
    """Group the days by city and source. Each day is [date, median, lowest, highest, monitors]."""
    daily = {}
    for city, source, *day in db.execute(DAILY).fetchall():
        daily.setdefault(city, {}).setdefault(source, []).append(day)
    monitors = {}
    for city, source, count in db.execute(MONITORS).fetchall():
        monitors.setdefault(city, {})[source] = count
    return {"monitors": monitors, "daily": daily, "journey": journey(db)}


def main():
    with duckdb.connect(DATABASE, read_only=True) as db:
        data = build(db)
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    TARGET.write_text(json.dumps(data, separators=(",", ":"), sort_keys=True) + "\n", encoding="utf-8")
    print(f"Wrote {TARGET}")


if __name__ == "__main__":
    main()
