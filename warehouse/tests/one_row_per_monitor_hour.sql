select location_id, measured_at from {{ ref('stg_readings') }}
group by all having count(*) > 1
