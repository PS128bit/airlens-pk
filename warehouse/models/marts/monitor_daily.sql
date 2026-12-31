-- One row per monitor and day.
select
    r.location_id,
    m.city,
    m.source_group,
    r.reading_date,
    count(*) as reported_hours,
    count(r.pm25) as valid_hours,
    avg(r.pm25) as pm25_mean,
    count(r.pm25) >= {{ var('min_valid_hours') }} as is_usable
from {{ ref('stg_readings') }} as r
inner join {{ ref('monitors') }} as m on r.location_id = m.location_id
group by r.location_id, m.city, m.source_group, r.reading_date
