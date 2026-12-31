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


def build(db):
    """Group the days by city and source. Each day is [date, median, lowest, highest, monitors]."""
    daily = {}
    for city, source, *day in db.execute(DAILY).fetchall():
        daily.setdefault(city, {}).setdefault(source, []).append(day)
    monitors = {}
    for city, source, count in db.execute(MONITORS).fetchall():
        monitors.setdefault(city, {})[source] = count
    return {"monitors": monitors, "daily": daily}


def main():
    with duckdb.connect(DATABASE, read_only=True) as db:
        data = build(db)
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    TARGET.write_text(json.dumps(data, separators=(",", ":"), sort_keys=True) + "\n", encoding="utf-8")
    print(f"Wrote {TARGET}")


if __name__ == "__main__":
    main()
