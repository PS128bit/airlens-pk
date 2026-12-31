-- One row per monitor and clock hour, with a verdict on whether the value is usable.
-- Nothing is deleted here: bad readings stay, labelled, so they can be counted.

with source as (

    select * from {{ source('files', 'readings') }}

),

hourly as (

    -- A few hours arrive twice. Keep one: a real value beats a placeholder.
    select
        location_id,
        measured_at,
        coalesce(avg(pm25) filter (where pm25 >= 0), min(pm25)) as pm25_raw
    from source
    group by location_id, measured_at

),

runs as (

    -- Consecutive equal values share a run_id, because the two row numbers
    -- grow together until the value changes.
    select
        *,
        row_number() over (partition by location_id order by measured_at)
        - row_number() over (partition by location_id, pm25_raw order by measured_at) as run_id
    from hourly

),

labelled as (

    select
        *,
        count(*) over (partition by location_id, pm25_raw, run_id) as run_length
    from runs

)

select
    location_id,
    measured_at,
    -- The timestamp marks the END of the hour, so 00:00 belongs to the day before.
    cast(measured_at - interval 1 second as date) as reading_date,
    pm25_raw,
    case
        when pm25_raw <= -900 then 'missing placeholder'
        when pm25_raw < 0 then 'negative'
        when pm25_raw > {{ var('max_plausible_pm25') }} then 'too high'
        when run_length >= {{ var('stuck_hours') }} then 'stuck sensor'
        else 'valid'
    end as quality,
    case when quality = 'valid' then pm25_raw end as pm25
from labelled
