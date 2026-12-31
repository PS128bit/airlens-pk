-- What was the worst week of each year, counting years from July so a smog season stays whole?
with weekly as (
    select
        *,
        year(reading_date - interval 6 months) as year_from_july,
        avg(pm25) over seven_days as pm25_7_day,
        count(*) over seven_days as days_in_window
    from city_daily
    window seven_days as (
        partition by city, source_group order by reading_date
        range between interval 6 days preceding and current row
    )
)

select
    city,
    source_group,
    year_from_july,
    reading_date as week_ending,
    cast(round(pm25_7_day) as int) as pm25
from weekly
-- Skip any week with a missing day: its average would not be comparable.
where days_in_window = 7
qualify row_number() over (
    partition by city, source_group, year_from_july order by pm25_7_day desc
) = 1
order by city, week_ending
