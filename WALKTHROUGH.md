# How the code works

Read this next to the code, in this order. Each part ends with a question an interviewer could ask.

## 1. Choosing monitors: `airlens/select_monitors.py`

`candidate_monitors.csv` lists every PM2.5 monitor found near the two cities. The script keeps the ones with a long, mostly complete record. Some sites are listed twice under different IDs, so it sorts by record length and skips a monitor whose twin is already kept.

**Could you be asked:** why not use every monitor? Because one site counted twice pulls the city's number towards that site, and a monitor with 10 days of data cannot show a trend.

## 2. Loading history: `airlens/archive.py` and `airlens/load.py`

`archive.py` knows how to talk to the archive: list the files, download one, and retry if the network fails. `load.py` decides what to download. It compares the available files with the ones already stored and fetches only the difference, plus the last 7 days again in case they grew.

Values are saved exactly as published, including the bad ones. If a cleaning rule turns out wrong, it can be changed without downloading anything again.

**Could you be asked:** what happens if you run it twice? Nothing changes. That property is called *idempotence*, and it makes a daily job safe to repeat after a failure.

## 3. Weather: `airlens/weather.py`

It asks Open-Meteo for one year at a time and skips finished years. It also stops if the reply is not in Pakistan time, because a five-hour shift would quietly ruin any comparison with the readings.

## 4. Cleaning: `warehouse/models/staging/stg_readings.sql`

Every reading gets a verdict in the `quality` column. Nothing is deleted, so bad data can be counted.

- **Missing placeholder:** the US monitors write -999 when they have no reading.
- **Stuck sensor:** the same value for 12 hours in a row. The `runs` step finds these with two `row_number()` calls. Both go up by one each hour, so their difference stays the same until the value changes. This is known as the *gaps and islands* pattern.
- **Day:** a timestamp marks the end of its hour, so midnight belongs to the day before.

**Could you be asked:** what does a window function do that `GROUP BY` cannot? It calculates across rows and still keeps every row.

## 5. Daily tables: `warehouse/models/marts/`

- `monitor_daily`: one row per monitor and day. A day is usable with at least 18 valid hours.
- `city_daily`: one row per city, source and day. It uses the median, so one faulty monitor cannot move the whole city.

The US monitors and the community monitors are never mixed. They are different instruments in different places, so a jump between them could come from the equipment and not the air.

## 6. Data tests: `warehouse/models/schema.yml` and `warehouse/tests/`

Each file in `warehouse/tests/` is a query for rows that should not exist. If it finds any, the run fails. `source_format_is_unchanged.sql` matters most: it stops the run if OpenAQ changes units or time zone.

## 7. Questions: `analysis/`

Six SQL files, one question each, with the answers in `RESULTS.md`. Start with `2_worst_weeks.sql`, which uses a CTE, a 7-day window and `QUALIFY` together.

**Could you be asked:** why `RANGE BETWEEN INTERVAL 6 DAYS` and not `ROWS BETWEEN 6 PRECEDING`? Days are missing. `ROWS` would reach back past the gap and call 10 days a week.

## 8. The dashboard: `airlens/export.py` and `dashboard/`

`export.py` writes one small JSON file with the finished daily numbers. The page is built from that file, so it needs no server or database.

- `app/lib/air.ts` works out every number quoted in the text, so the words stay true when the data changes.
- `Rooftop.tsx` and `app/lib/pov.ts` draw the opening view from a rooftop. `app/lib/town.ts` builds the two towns from simple shapes, the same way every time. `MonthWheel.tsx` is the dial: it turns the pointer's angle into a month and takes the shorter way round, so December leads into January of the next year.
- `Spiral.tsx` and `app/lib/scene.ts` draw the 3D view with Three.js. Time winds outwards, one turn a year, so all the winters line up on one side. `app/lib/spiral.ts` holds the maths that turns a day into a place, and a place back into a day when you point at it.
- `Making.tsx` and `app/lib/flow.ts` tell the story of the pipeline at the end of the page. Each speck stands for the same number of readings, and `export.py` counts how many are left after each step, so the picture follows the real data.
- `Calendar.tsx` draws one stripe per day. On a phone a day would be thinner than a pixel, so it draws weeks instead.
- `Spread.tsx` breaks its line at missing days. Joining across a gap would invent data.

For the flat charts, D3 does the maths (scales and shapes) and React draws the result.

The haze in the rooftop view is worked out, not painted. PM2.5 blocks about 5 m² of light per gram when dry ([source](https://pmc.ncbi.nlm.nih.gov/articles/PMC9861879/)). I add 40% for damp winter air, which is an assumption. From that, `air.ts` gets how much light is lost per metre, and the distance where a dark object keeps only 5% of its contrast, which is the usual meaning of visibility. At 175 µg/m³ that is about 2.4 km.

**Could you be asked:** how accurate is that distance? It is an estimate. Fog and very humid air can cut it far below this, and the same humidity is used for every month.

All 2,700 columns are one shape drawn many times in a single call (instancing), with the height set on the graphics card by a small shader. Drawing 2,700 separate objects would be much slower.

The colours get lighter as the air gets worse, and a height always has the same colour as its number. If a device has no 3D support, or the reader has asked for less motion, the page falls back to flat charts or a still scene.

**Could you be asked:** what is the weakness of a 3D chart? Tall columns hide the ones behind, and depth makes heights hard to compare. That is why the same days are also drawn flat below, and why the slider reads out exact values.

**Could you be asked:** why show the gaps so clearly? They are the finding. Hiding them would make the record look better than it is.

## 9. The daily run: `.github/workflows/pipeline.yml`

GitHub runs everything each morning at 08:17 Pakistan time and saves the new results. If any step or data test fails, the run stops and GitHub emails you.

Two safety choices are worth knowing:

- **Exact versions:** each `uses:` line names one exact commit of a GitHub action, so nobody can change what runs by moving a version tag.
- **Least access:** the job that runs the pipeline can only read the repository. A separate small job saves the results, and it never runs for a pull request.

## 10. The weather study: `airlens/weather_effect.py`

Winter is both cold and smoggy. A plain comparison would say that cold causes smog, when much of it is simply the season. So each day is compared only with other days of the same month and year: every value has its month's average subtracted first.

What is left goes into a regression, which estimates the effect of wind, rain, temperature and humidity at the same time. PM2.5 is logged, so the answers are percentages.

- **Likely range:** the 95% interval. If it runs from below zero to above zero, the data cannot tell which way the effect goes.
- **Neighbouring days:** smog lingers, so ten days in a row are not ten separate pieces of evidence. The ranges allow for days up to a week apart being linked. Ignoring that would make them look too certain.
- **The test:** it makes up data with effects we already know and checks that the code finds them.

**Could you be asked:** does this prove wind clears the smog? No. It fits that idea, but things we did not measure, such as how low the warm air layer sits, change along with the wind. The weather is also one modelled point per city, not a reading at each monitor.

## 11. The forecast test: `airlens/forecast.py`

It predicts the next day's PM2.5 from what was known the evening before: today's level, the change since yesterday, the last week's average, today's weather and the time of year. The model is a regression with a small penalty (ridge), which keeps the weights sensible when there is little data.

- **Fair testing:** each month is predicted by a model that has only seen earlier months. Mixing the days at random would let it learn from Tuesday and Thursday to "predict" Wednesday, and the score would look far too good.
- **The simple guess:** every score is compared with "tomorrow will be the same as today". A model that cannot beat that is not worth having.
- **Gaps:** the days sit on a full calendar first, so "yesterday" is never the day before a gap.

The result is modest, and in one case the model loses. Leaving that row in is the point: the test was fixed before looking at the results, and nothing was tuned afterwards to improve them.

**Could you be asked:** how would you improve it? Use a real weather forecast for tomorrow in place of today's weather, since wind is the strongest effect found in section 10. Then collect more winters.
