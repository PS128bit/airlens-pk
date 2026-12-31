-- How bad was each smog season (November to January)? The latest one may still be running.
-- The WHO 2021 guideline for a single day is 15 µg/m³.
select
    city,
    source_group,
    year(reading_date - interval 1 month) as season_starting,
    count(*) as usable_days,
    cast(round(avg(pm25)) as int) as average,
    cast(round(max(pm25)) as int) as worst_day,
    cast(round(100 * avg(cast(pm25 > 15 as int))) as int) as percent_days_over_who,
    cast(round(100 * avg(cast(pm25 > 150 as int))) as int) as percent_days_over_150
from city_daily
where month(reading_date) in (11, 12, 1)
group by all
having count(*) >= 30
order by city, season_starting
