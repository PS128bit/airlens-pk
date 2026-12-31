select m.location_id from {{ ref('monitors') }} as m
left join {{ ref('monitor_daily') }} as d on m.location_id = d.location_id
where d.location_id is null
