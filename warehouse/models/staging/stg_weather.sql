select
    city,
    measured_at,
    cast(measured_at as date) as weather_date,
    temperature_2m as temperature_c,
    relative_humidity_2m as humidity_percent,
    precipitation as rain_mm,
    wind_speed_10m as wind_kmh
from {{ source('files', 'weather') }}
where temperature_2m is not null
