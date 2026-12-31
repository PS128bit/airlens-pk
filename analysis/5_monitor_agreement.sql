-- On one day in one city, how far apart are the community monitors?
with daily as (
    select
        city,
        case when month(reading_date) in (11, 12, 1) then 'smog season' else 'rest of year' end as period,
        monitors,
        pm25,
        pm25_highest_monitor / nullif(pm25_lowest_monitor, 0) as ratio
    from city_daily
    where source_group = 'community' and monitors >= 3
)

select
    city,
    period,
    count(*) as days,
    round(avg(monitors), 1) as average_monitors,
    cast(round(median(pm25)) as int) as typical_pm25,
    round(median(ratio), 1) as highest_vs_lowest_monitor
from daily
group by all
order by city, period
