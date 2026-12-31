import gzip
from datetime import date

import pandas as pd
import pytest
import requests

from airlens import archive, load, weather
from airlens.select_monitors import select

HEADER = "location_id,sensors_id,location,datetime,lat,lon,parameter,units,value\n"


def test_listing_reads_keys_and_next_page():
    xml = (
        '<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">'
        "<NextContinuationToken>abc=</NextContinuationToken>"
        "<Contents><Key>a.csv.gz</Key></Contents><Contents><Key>b.csv.gz</Key></Contents></ListBucketResult>"
    )
    assert archive.parse_listing(xml) == (["a.csv.gz", "b.csv.gz"], "abc=")


@pytest.mark.parametrize("quote", ["", '"'])  # the archive quotes fields only in newer files
def test_file_keeps_pm25_only_and_bad_values_untouched(quote):
    q = quote
    rows = (
        f"8664,1,{q}Lahore{q},{q}2024-01-01T01:00:00+05:00{q},31.5,74.3,{q}pm25{q},µg/m³,{q}-999.0{q}\n"
        f"8664,2,{q}Lahore{q},{q}2024-01-01T01:00:00+05:00{q},31.5,74.3,{q}temperature{q},c,{q}12.0{q}\n"
    )
    table = archive.parse_file(gzip.compress((HEADER + rows).encode()))
    assert table["pm25"].tolist() == [-999.0]
    assert table["measured_at"].tolist() == [pd.Timestamp("2024-01-01 01:00")]
    assert table["utc_offset"].tolist() == ["+05:00"]


def test_rerun_fetches_only_new_and_recent_files():
    old, recent, new = (f"x/location-1-{d}.csv.gz" for d in ("20261101", "20261230", "20261220"))
    assert load.files_to_fetch([old, recent, new], {old, recent}, date(2026, 12, 31)) == [recent, new]


def test_get_retries_then_gives_up(monkeypatch):
    calls = []

    def refuse(*args, **kwargs):
        calls.append(1)
        raise requests.ConnectionError("down")

    monkeypatch.setattr(archive.requests, "get", refuse)
    monkeypatch.setattr(archive.time, "sleep", lambda seconds: None)
    with pytest.raises(requests.ConnectionError):
        archive.get("https://example.com", attempts=3)
    assert len(calls) == 3


def test_weather_rejects_a_wrong_clock():
    with pytest.raises(ValueError):
        weather.parse({"utc_offset_seconds": 0, "hourly": {"time": []}}, "Lahore")


def test_selection_drops_short_records_and_second_listings():
    base = {"city": "Lahore", "name": "x", "group": "community", "lat": 31.5, "lon": 74.3}
    rows = [
        (1, 400, 95, 24, "2"),  # kept
        (2, 300, 95, 24, "1"),  # second listing of 1
        (3, 50, 95, 24, None),  # too short
        (4, 300, 40, 24, None),  # too many gaps
        (5, 300, 95, 0, None),  # no PM2.5
    ]
    hours = "median_pm25_hours_in_5_sampled_days"
    names = ["location_id", "days_with_files", "percent_of_days", hours, "possible_duplicate_of"]
    table = pd.DataFrame([{**base, **dict(zip(names, row, strict=True))} for row in rows])
    assert select(table)["location_id"].tolist() == [1]
