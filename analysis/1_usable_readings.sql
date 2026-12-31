-- How much of each source can we use?
select
    m.city,
    m.source_group,
    year(r.reading_date) as year,
    count(*) as readings,
    round(100 * avg(cast(r.quality = 'valid' as int)), 1) as valid_percent,
    count(*) filter (where r.quality = 'missing placeholder') as placeholders,
    count(*) filter (where r.quality = 'stuck sensor') as stuck,
    count(*) filter (where r.quality in ('negative', 'too high')) as impossible
from stg_readings as r
inner join monitors as m on r.location_id = m.location_id
group by all
order by m.city, year, m.source_group
