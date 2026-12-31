"""Choose which monitors to use, and write them to the dbt seed `monitors.csv`.

A community monitor is kept when it:
  1. reports PM2.5,
  2. has files for at least 180 days,
  3. has files for at least 70% of the days between its first and last file,
  4. is not a second listing of a site that is already kept.
The two US diplomatic monitors are always kept, as the only history before 2025.
"""

from pathlib import Path

import pandas as pd

CANDIDATES = Path(__file__).parent / "candidate_monitors.csv"
SEED = Path("warehouse/seeds/monitors.csv")
MIN_DAYS = 180
MIN_PERCENT = 70


def select(candidates):
    is_us = candidates["group"] == "US diplomatic"
    good = (
        (candidates["median_pm25_hours_in_5_sampled_days"] > 0)
        & (candidates["days_with_files"] >= MIN_DAYS)
        & (candidates["percent_of_days"] >= MIN_PERCENT)
    )
    kept = []
    # Longest record first, so the better of two duplicate listings wins.
    for row in candidates[is_us | good].sort_values("days_with_files", ascending=False).itertuples():
        twins = {int(i) for i in str(row.possible_duplicate_of).split() if i != "nan"}
        if not twins & {k.location_id for k in kept}:
            kept.append(row)
    chosen = pd.DataFrame(kept)
    chosen["source_group"] = chosen["group"].map({"US diplomatic": "us_diplomatic", "community": "community"})
    chosen["city"] = chosen["city"].replace({"Islamabad-Rawalpindi": "Islamabad"})
    columns = ["location_id", "name", "city", "source_group", "lat", "lon"]
    return chosen[columns].sort_values(["city", "source_group", "location_id"])


if __name__ == "__main__":
    monitors = select(pd.read_csv(CANDIDATES))
    SEED.parent.mkdir(parents=True, exist_ok=True)
    monitors.to_csv(SEED, index=False, lineterminator="\n")
    print(monitors.groupby(["city", "source_group"]).size().to_string())
