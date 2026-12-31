select city, source_group, reading_date from {{ ref('city_daily') }}
group by all having count(*) > 1
