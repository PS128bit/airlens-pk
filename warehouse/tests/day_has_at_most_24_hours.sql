select * from {{ ref('monitor_daily') }} where reported_hours > 24
