import duckdb

from airlens.export import build


def test_export_groups_days_by_city_and_source():
    db = duckdb.connect()
    db.execute("""
        create table monitors as
            select 1 as location_id, 'Lahore' as city, 'community' as source_group,
                31.5204::double as lat, 74.3587::double as lon
            union all select 2, 'Lahore', 'community', 31.6, 74.4;
        create table stg_readings as select 1 as location_id, 'valid' as quality
            union all select 1, 'stuck sensor' union all select 2, 'valid';
        create table monitor_daily as select true as is_usable union all select false;
        create table city_daily as select 'Lahore' as city, 'community' as source_group,
            date '2026-12-27' as reading_date, 2 as monitors,
            170.4 as pm25, 76.6 as pm25_lowest_monitor, 235.0 as pm25_highest_monitor
    """)
    assert build(db) == {
        "monitors": {"Lahore": {"community": 2}},
        "daily": {"Lahore": {"community": [["2026-12-27", 170, 77, 235, 2]]}},
        "journey": {
            "quality": {"valid": 2, "stuck sensor": 1},
            "monitor_days": 2,
            "usable_monitor_days": 1,
            "city_days": 1,
            "sources": {"Lahore": [[31.52, 74.359, 2], [31.6, 74.4, 1]]},
        },
    }
