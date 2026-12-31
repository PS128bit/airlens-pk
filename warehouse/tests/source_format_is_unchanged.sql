-- Fails if OpenAQ changes units or the clock, which would silently corrupt every average.
select * from {{ source('files', 'readings') }}
where units <> 'µg/m³' or utc_offset <> '+05:00'
