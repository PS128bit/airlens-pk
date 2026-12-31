-- One row per city and day.
select
    city,
    weather_date,
    count(*) as hours,
    avg(temperature_c) as temperature_c,
    avg(humidity_percent) as humidity_percent,
    sum(rain_mm) as rain_mm,
    avg(wind_kmh) as wind_kmh
from {{ ref('stg_weather') }}
group by city, weather_date
having count(*) = 24
