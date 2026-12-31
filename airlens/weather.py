"""Fetch hourly weather for both cities from Open-Meteo into data/weather.

Weather data by Open-Meteo.com (CC BY 4.0), based on ERA5. Free for non-commercial use.
Safe to run again: only years that can still change are requested again.
"""

import time
from datetime import date, timedelta
from pathlib import Path

import pandas as pd

from airlens.archive import get

URL = "https://archive-api.open-meteo.com/v1/archive"
CITIES = {"Lahore": (31.52, 74.34), "Islamabad": (33.69, 73.05)}
VARIABLES = ["temperature_2m", "relative_humidity_2m", "precipitation", "wind_speed_10m", "wind_direction_10m"]
WEATHER = Path("data/weather")
FIRST_YEAR = 2019
DELAY_DAYS = 6  # ERA5 arrives about five days late
PAUSE_SECONDS = 5  # a free, shared service: spread the requests out
ATTEMPTS = 7  # it can stop answering for a minute or two, so be patient


def parse(payload, city):
    """Turn one API reply into a table, checking that times are Pakistan time."""
    if payload["utc_offset_seconds"] != 5 * 3600:
        raise ValueError(f"expected UTC+05:00, got {payload['utc_offset_seconds']} seconds")
    hourly = pd.DataFrame(payload["hourly"])
    hourly["measured_at"] = pd.to_datetime(hourly.pop("time"))
    return hourly.assign(city=city)


def main():
    WEATHER.mkdir(parents=True, exist_ok=True)
    newest = date.today() - timedelta(days=DELAY_DAYS)
    for city, (lat, lon) in CITIES.items():
        for year in range(FIRST_YEAR, newest.year + 1):
            target = WEATHER / f"{city.lower()}_{year}.parquet"
            # A finished year is final once every late reading has had time to arrive.
            if target.exists() and newest > date(year + 1, 1, 31):
                continue
            params = {
                "latitude": lat,
                "longitude": lon,
                "start_date": f"{year}-01-01",
                "end_date": min(newest, date(year, 12, 31)).isoformat(),
                "hourly": ",".join(VARIABLES),
                "timezone": "Asia/Karachi",
            }
            table = parse(get(URL, params, attempts=ATTEMPTS).json(), city)
            table.to_parquet(target, index=False)
            print(f"{city} {year}: {len(table)} hours", flush=True)
            time.sleep(PAUSE_SECONDS)


if __name__ == "__main__":
    main()
