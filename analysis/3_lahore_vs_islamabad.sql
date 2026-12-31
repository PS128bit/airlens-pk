-- How much dirtier is Lahore, comparing only days when both cities have data?
select
    l.source_group,
    month(l.reading_date) as month,
    count(*) as shared_days,
    cast(round(avg(l.pm25)) as int) as lahore,
    cast(round(avg(i.pm25)) as int) as islamabad,
    round(avg(l.pm25) / avg(i.pm25), 1) as times_higher
from city_daily as l
inner join city_daily as i
    on l.reading_date = i.reading_date and l.source_group = i.source_group
where l.city = 'Lahore' and i.city = 'Islamabad'
group by all
order by l.source_group, month
