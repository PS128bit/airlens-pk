-- One row per city, source group and day. The two source groups are different
-- instruments in different places, so they stay in separate rows.
select
    city,
    source_group,
    reading_date,
    count(*) as monitors,
    -- The median keeps one faulty monitor from moving the whole city.
    median(pm25_mean) as pm25,
    min(pm25_mean) as pm25_lowest_monitor,
    max(pm25_mean) as pm25_highest_monitor
from {{ ref('monitor_daily') }}
where is_usable
group by city, source_group, reading_date
