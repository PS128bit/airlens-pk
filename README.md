# airlens-pk

Daily PM2.5 pipeline for Lahore and Islamabad, with checks on how reliable each reading is.

**Status:** the pipeline, dashboard, weather study and forecast test all work.

## The question

How much can we trust the smog numbers? The US diplomatic monitors in both cities stopped reporting in March 2025, and community monitors took over from late May 2025. This project measures how usable each source is before drawing conclusions from it.

**[See the results](analysis/RESULTS.md)** · [How the code works](WALKTHROUGH.md)

## The SQL, if you only read four files

| Query | What it works out | What it uses |
| --- | --- | --- |
| [Clean the readings](warehouse/models/staging/stg_readings.sql) | Which of about 600,000 hourly readings can be trusted, including sensors stuck on one value | CTEs, window functions, gaps and islands |
| [Worst week of each year](analysis/2_worst_weeks.sql) | Lahore's worst 7 days on the US monitor averaged 479 µg/m³, ending 12 November 2024 | 7-day `RANGE` window, `ROW_NUMBER`, `QUALIFY` |
| [Lahore against Islamabad](analysis/3_lahore_vs_islamabad.sql) | How many times dirtier Lahore is, using only days when both cities have data | Self-join, grouping |
| [Calm, windy, wet and dry days](analysis/6_weather_days.sql) | How PM2.5 differs between the calmest and windiest third of smog-season days | Join, `NTILE`, filtered medians |

The tables are built with dbt, and [data tests](warehouse/tests) stop the daily run if a day is counted twice or the source changes its units. The dialect is DuckDB.

## Does the weather explain the smog?

Partly. In the smog months (October to February), a day with wind 5 km/h faster than another day of the same month has about 20 to 40% less PM2.5. This holds in both cities and for both kinds of monitor, and is the clearest effect.

Rain goes with about 20% less in the longer US record. In the community record the direction is the same but there are too few rainy days to be sure. Temperature and humidity show no steady pattern.

Wind, rain, temperature and humidity together go with only 10 to 31% of the day-to-day swings. This is a pattern, not proof of cause.

## Can today predict tomorrow?

Only slightly better than guessing that tomorrow will be the same as today. Tested on past days it had never seen, the model's average miss was up to 11% smaller than that guess in seven of eight comparisons. In the eighth, Islamabad's community monitors in the smog months, it was about 12% worse, with little more than one earlier winter to learn from.

Smog lingers, so "same as today" is hard to beat. This is a test on past days and not a live forecast, because readings and weather reach their archives several days late.

## How it fits together

1. **Load:** Python copies hourly readings from the OpenAQ archive and weather from Open-Meteo.
2. **Clean:** dbt and DuckDB label every reading as valid or not, and keep the bad ones for counting.
3. **Test:** data tests stop the run if something looks wrong.
4. **Answer:** six SQL queries, a weather study and a forecast test answer eight questions.
5. **Show:** a Next.js dashboard with Three.js and D3 in `dashboard/`.
6. **Repeat:** GitHub Actions runs it all every day.

## Run it (Windows)

```
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt

python -m airlens.load
python -m airlens.weather
dbt build --project-dir warehouse --profiles-dir warehouse
python -m airlens.report
python -m airlens.export
```

To open the dashboard at http://localhost:3000 (needs Node.js):

```
cd dashboard
npm install
npm run dev
```

The first load downloads several years of files and can take a while. Later runs fetch only what is new.

## Limits

- The two sources are different instruments in different places, so their numbers are never joined into one trend.
- Community monitors are low-cost sensors and are not corrected for humidity.
- "Islamabad" includes nearby Rawalpindi, and has far fewer monitors than Lahore.
- New readings reach the archive a few days late.

## Credits

Readings: [OpenAQ](https://openaq.org) and the original providers. Weather: [Open-Meteo](https://open-meteo.com), CC BY 4.0, based on ERA5.
