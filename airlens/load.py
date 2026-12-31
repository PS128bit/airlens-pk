"""Copy the chosen monitors' readings into data/raw, one Parquet file per monitor and year.

Safe to run again: only files that are not stored yet are downloaded. Files from the
last few days are fetched again, because the archive can still add hours to them.
"""

import argparse
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from pathlib import Path

import pandas as pd

from airlens.archive import download, list_files
from airlens.select_monitors import SEED

RAW = Path("data/raw")
REFRESH_DAYS = 7
FIRST_YEAR = {"us_diplomatic": 2019, "community": 2025}


def file_date(path):
    return date.fromisoformat(re.search(r"-(\d{8})\.csv\.gz$", path)[1])


def files_to_fetch(available, stored, today):
    """New files, plus recent ones that may have grown since the last run."""
    recent = today - timedelta(days=REFRESH_DAYS)
    return [path for path in available if path not in stored or file_date(path) >= recent]


def load_year(location_id, year, pool, today):
    """Bring one monitor-year up to date. Returns the number of files downloaded."""
    target = RAW / f"{location_id}_{year}.parquet"
    current = pd.read_parquet(target) if target.exists() else None
    stored = set(current["source_file"]) if current is not None else set()
    wanted = files_to_fetch(list_files(location_id, year), stored, today)
    if not wanted:
        return 0
    fresh = [table for table in pool.map(download, wanted) if len(table)]
    if current is not None:
        fresh.insert(0, current[~current["source_file"].isin(wanted)])
    if fresh:
        table = pd.concat(fresh).sort_values(["sensor_id", "measured_at"], ignore_index=True)
        # Write beside the target, then swap, so a crash never leaves half a file.
        part = target.with_suffix(".part")
        table.to_parquet(part, index=False)
        part.replace(target)
    return len(wanted)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only", type=int, nargs="*", help="location IDs to load (default: all)")
    args = parser.parse_args()

    RAW.mkdir(parents=True, exist_ok=True)
    today = date.today()
    monitors = pd.read_csv(SEED)
    if args.only:
        monitors = monitors[monitors["location_id"].isin(args.only)]
    with ThreadPoolExecutor(32) as pool:
        for monitor in monitors.itertuples():
            last_year = 2025 if monitor.source_group == "us_diplomatic" else today.year
            years = range(FIRST_YEAR[monitor.source_group], last_year + 1)
            count = sum(load_year(monitor.location_id, year, pool, today) for year in years)
            print(f"{monitor.location_id} {monitor.name}: {count} files", flush=True)


if __name__ == "__main__":
    main()
