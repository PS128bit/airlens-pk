import duckdb

from airlens.export import build


def test_export_groups_days_by_city_and_source():
    db = duckdb.connect()
    db.execute("""
        create table monitors as select 'Lahore' as city, 'community' as source_group
        union all select 'Lahore', 'community';
        create table city_daily as select 'Lahore' as city, 'community' as source_group,
            date '2026-12-27' as reading_date, 2 as monitors,
            170.4 as pm25, 76.6 as pm25_lowest_monitor, 235.0 as pm25_highest_monitor
    """)
    assert build(db) == {
        "monitors": {"Lahore": {"community": 2}},
        "daily": {"Lahore": {"community": [["2026-12-27", 170, 77, 235, 2]]}},
    }
