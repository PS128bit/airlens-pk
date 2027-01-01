# Results

Written by `python -m airlens.report`. PM2.5 is in µg/m³.

Readings from 2019-05-23 to 2026-12-28.

## How much of each source can we use?

| city | source_group | year | readings | valid_percent | placeholders | stuck | impossible |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Islamabad | us_diplomatic | 2019 | 5254 | 98.7 | 70 | 0 | 0 |
| Islamabad | us_diplomatic | 2020 | 8498 | 99.5 | 42 | 0 | 2 |
| Islamabad | us_diplomatic | 2021 | 5078 | 58.7 | 2093 | 0 | 2 |
| Islamabad | us_diplomatic | 2022 | 4582 | 50.4 | 2258 | 0 | 13 |
| Islamabad | us_diplomatic | 2023 | 4784 | 89.7 | 490 | 0 | 2 |
| Islamabad | us_diplomatic | 2024 | 6857 | 94.0 | 346 | 0 | 66 |
| Islamabad | community | 2025 | 46958 | 100.0 | 0 | 0 | 0 |
| Islamabad | us_diplomatic | 2025 | 1505 | 97.8 | 33 | 0 | 0 |
| Islamabad | community | 2026 | 91196 | 100.0 | 0 | 0 | 0 |
| Lahore | us_diplomatic | 2019 | 5269 | 96.2 | 198 | 0 | 0 |
| Lahore | us_diplomatic | 2020 | 8388 | 96.9 | 259 | 0 | 1 |
| Lahore | us_diplomatic | 2021 | 7679 | 75.5 | 1716 | 0 | 168 |
| Lahore | us_diplomatic | 2022 | 5776 | 45.6 | 3144 | 0 | 0 |
| Lahore | us_diplomatic | 2023 | 7551 | 91.8 | 615 | 0 | 4 |
| Lahore | us_diplomatic | 2024 | 8348 | 79.0 | 1574 | 120 | 55 |
| Lahore | community | 2025 | 71759 | 100.0 | 0 | 0 | 0 |
| Lahore | us_diplomatic | 2025 | 1505 | 75.2 | 373 | 0 | 0 |
| Lahore | community | 2026 | 307963 | 100.0 | 0 | 17 | 0 |

[Query](1_usable_readings.sql)

## What was the worst week of each year, counting years from July so a smog season stays whole?

| city | source_group | year_from_july | week_ending | pm25 |
| --- | --- | --- | --- | --- |
| Islamabad | us_diplomatic | 2018 | 2019-06-15 | 37 |
| Islamabad | us_diplomatic | 2019 | 2019-12-10 | 131 |
| Islamabad | us_diplomatic | 2020 | 2020-12-26 | 111 |
| Islamabad | us_diplomatic | 2021 | 2021-12-25 | 150 |
| Islamabad | us_diplomatic | 2022 | 2023-01-30 | 89 |
| Islamabad | us_diplomatic | 2023 | 2023-11-02 | 72 |
| Islamabad | us_diplomatic | 2024 | 2024-12-22 | 157 |
| Islamabad | community | 2024 | 2025-06-24 | 51 |
| Islamabad | community | 2025 | 2025-12-20 | 208 |
| Islamabad | community | 2026 | 2026-12-03 | 157 |
| Lahore | us_diplomatic | 2018 | 2019-06-03 | 140 |
| Lahore | us_diplomatic | 2019 | 2019-12-11 | 333 |
| Lahore | us_diplomatic | 2020 | 2020-11-15 | 360 |
| Lahore | us_diplomatic | 2021 | 2021-12-27 | 434 |
| Lahore | us_diplomatic | 2022 | 2023-01-10 | 365 |
| Lahore | us_diplomatic | 2023 | 2023-12-27 | 388 |
| Lahore | us_diplomatic | 2024 | 2024-11-12 | 479 |
| Lahore | community | 2024 | 2025-06-29 | 66 |
| Lahore | community | 2025 | 2025-11-03 | 274 |
| Lahore | community | 2026 | 2026-12-04 | 280 |

[Query](2_worst_weeks.sql)

## How much dirtier is Lahore, comparing only days when both cities have data?

| source_group | month | shared_days | lahore | islamabad | times_higher |
| --- | --- | --- | --- | --- | --- |
| community | 1 | 31 | 161 | 115 | 1.4 |
| community | 2 | 28 | 136 | 78 | 1.7 |
| community | 3 | 31 | 74 | 44 | 1.7 |
| community | 4 | 30 | 49 | 28 | 1.7 |
| community | 5 | 33 | 47 | 32 | 1.5 |
| community | 6 | 59 | 47 | 35 | 1.3 |
| community | 7 | 62 | 52 | 31 | 1.7 |
| community | 8 | 62 | 46 | 33 | 1.4 |
| community | 9 | 60 | 57 | 39 | 1.5 |
| community | 10 | 62 | 127 | 55 | 2.3 |
| community | 11 | 59 | 211 | 109 | 1.9 |
| community | 12 | 59 | 200 | 138 | 1.5 |
| us_diplomatic | 1 | 104 | 204 | 86 | 2.4 |
| us_diplomatic | 2 | 49 | 112 | 67 | 1.7 |
| us_diplomatic | 3 | 43 | 79 | 34 | 2.4 |
| us_diplomatic | 4 | 48 | 69 | 31 | 2.2 |
| us_diplomatic | 5 | 47 | 78 | 27 | 2.9 |
| us_diplomatic | 6 | 99 | 65 | 33 | 2.0 |
| us_diplomatic | 7 | 105 | 53 | 30 | 1.8 |
| us_diplomatic | 8 | 120 | 45 | 25 | 1.8 |
| us_diplomatic | 9 | 110 | 66 | 33 | 2.0 |
| us_diplomatic | 10 | 133 | 137 | 49 | 2.8 |
| us_diplomatic | 11 | 91 | 255 | 71 | 3.6 |
| us_diplomatic | 12 | 99 | 262 | 106 | 2.5 |

[Query](3_lahore_vs_islamabad.sql)

## How bad was each smog season (November to January)? The latest one may still be running.

| city | source_group | season_starting | usable_days | average | worst_day | percent_days_over_who | percent_days_over_150 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Islamabad | us_diplomatic | 2019 | 91 | 79 | 185 | 100 | 2 |
| Islamabad | us_diplomatic | 2020 | 74 | 79 | 155 | 100 | 1 |
| Islamabad | us_diplomatic | 2021 | 40 | 97 | 221 | 100 | 8 |
| Islamabad | us_diplomatic | 2024 | 92 | 101 | 226 | 100 | 9 |
| Islamabad | community | 2025 | 91 | 136 | 235 | 100 | 38 |
| Islamabad | community | 2026 | 58 | 98 | 190 | 100 | 10 |
| Lahore | us_diplomatic | 2019 | 92 | 212 | 471 | 100 | 68 |
| Lahore | us_diplomatic | 2020 | 83 | 224 | 441 | 100 | 81 |
| Lahore | us_diplomatic | 2021 | 50 | 270 | 510 | 100 | 84 |
| Lahore | us_diplomatic | 2023 | 86 | 269 | 488 | 100 | 94 |
| Lahore | us_diplomatic | 2024 | 91 | 265 | 630 | 100 | 90 |
| Lahore | community | 2025 | 91 | 199 | 310 | 100 | 80 |
| Lahore | community | 2026 | 58 | 193 | 337 | 100 | 78 |

[Query](4_smog_seasons.sql)

## On one day in one city, how far apart are the community monitors?

| city | period | days | average_monitors | typical_pm25 | highest_vs_lowest_monitor |
| --- | --- | --- | --- | --- | --- |
| Islamabad | rest of year | 426 | 10.1 | 37 | 1.7 |
| Islamabad | smog season | 143 | 9.2 | 114 | 1.9 |
| Lahore | rest of year | 428 | 26.7 | 53 | 2.8 |
| Lahore | smog season | 149 | 27.7 | 202 | 3.0 |

[Query](5_monitor_agreement.sql)

## In the smog months (October to February), what is PM2.5 like on dry, rainy, calm and windy days?

| city | source_group | days | rainy_days | dry | rainy | calm | windy |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Islamabad | community | 237 | 38 | 91 | 69 | 121 | 77 |
| Islamabad | us_diplomatic | 532 | 96 | 70 | 50 | 88 | 57 |
| Lahore | community | 237 | 29 | 176 | 96 | 207 | 124 |
| Lahore | us_diplomatic | 685 | 71 | 200 | 134 | 260 | 138 |

[Query](6_weather_days.sql)

## Within the same smog month, how much does PM2.5 differ when the weather changes?

| city | source_group | days | change | pm25_percent | likely_range |
| --- | --- | --- | --- | --- | --- |
| Islamabad | community | 237 | wind 5 km/h faster | -31% | -38% to -24% |
| Islamabad | community | 237 | 1 mm of rain or more | -4% | -16% to +10% |
| Islamabad | community | 237 | 5 °C warmer | -6% | -19% to +8% |
| Islamabad | community | 237 | humidity 10 points higher | -3% | -9% to +3% |
| Islamabad | us_diplomatic | 532 | wind 5 km/h faster | -22% | -27% to -17% |
| Islamabad | us_diplomatic | 532 | 1 mm of rain or more | -18% | -26% to -10% |
| Islamabad | us_diplomatic | 532 | 5 °C warmer | -6% | -15% to +4% |
| Islamabad | us_diplomatic | 532 | humidity 10 points higher | -6% | -9% to -2% |
| Lahore | community | 237 | wind 5 km/h faster | -42% | -51% to -32% |
| Lahore | community | 237 | 1 mm of rain or more | -10% | -26% to +9% |
| Lahore | community | 237 | 5 °C warmer | +11% | -4% to +29% |
| Lahore | community | 237 | humidity 10 points higher | +5% | -4% to +16% |
| Lahore | us_diplomatic | 685 | wind 5 km/h faster | -24% | -36% to -10% |
| Lahore | us_diplomatic | 685 | 1 mm of rain or more | -20% | -30% to -9% |
| Lahore | us_diplomatic | 685 | 5 °C warmer | +15% | -7% to +42% |
| Lahore | us_diplomatic | 685 | humidity 10 points higher | +3% | -4% to +10% |

Share of the day-to-day swings that goes with these four: Islamabad community: 26%, Islamabad us_diplomatic: 20%, Lahore community: 31%, Lahore us_diplomatic: 10%.

[Code](../airlens/weather_effect.py)

## How well can today's readings and weather predict tomorrow's PM2.5?

| city | source_group | days_tested | period | same_as_today_error | model_error | improvement |
| --- | --- | --- | --- | --- | --- | --- |
| Islamabad | community | 146 | October to February | 14.3 | 16.0 | -12% |
| Islamabad | community | 214 | rest of year | 6.6 | 6.2 | +5% |
| Islamabad | us_diplomatic | 357 | October to February | 15.1 | 14.0 | +8% |
| Islamabad | us_diplomatic | 500 | rest of year | 6.4 | 5.8 | +10% |
| Lahore | community | 146 | October to February | 29.0 | 27.9 | +4% |
| Lahore | community | 214 | rest of year | 13.6 | 12.1 | +11% |
| Lahore | us_diplomatic | 504 | October to February | 49.6 | 46.3 | +7% |
| Lahore | us_diplomatic | 511 | rest of year | 18.4 | 16.4 | +11% |

Errors are the average miss in µg/m³. The simple guess is that tomorrow will be the same as today.

[Code](../airlens/forecast.py)
