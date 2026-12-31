-- In the smog months (October to February), what is PM2.5 like on dry, rainy, calm and windy days?
with days as (
    select city, source_group, pm25, rain_mm, wind_kmh,
        -- "Calm" and "windy" are the calmest and windiest thirds for that city and source.
        ntile(3) over (partition by city, source_group order by wind_kmh) as wind_third
    from city_daily
    join weather_daily using (city)
    where reading_date = weather_date and month(reading_date) in (10, 11, 12, 1, 2)
)

select
    city,
    source_group,
    count(*) as days,
    count(*) filter (where rain_mm >= 1) as rainy_days,
    cast(round(median(pm25) filter (where rain_mm < 1)) as int) as dry,
    cast(round(median(pm25) filter (where rain_mm >= 1)) as int) as rainy,
    cast(round(median(pm25) filter (where wind_third = 1)) as int) as calm,
    cast(round(median(pm25) filter (where wind_third = 3)) as int) as windy
from days
group by city, source_group
order by city, source_group
