"""Test how well today's readings and weather can predict tomorrow's PM2.5.

This is a test on past days, not a live forecast: the readings and the weather both reach
their archives several days late. Each month is predicted by a model that has only seen
earlier months, the way it would have worked at the time.
"""

import numpy as np
import pandas as pd

QUESTION = "How well can today's readings and weather predict tomorrow's PM2.5?"
COLUMNS = ["city", "source_group", "days_tested", "period", "same_as_today_error", "model_error", "improvement"]
MIN_TRAINING_DAYS = 200
SMOG_MONTHS = [10, 11, 12, 1, 2]

SQL = """
    select city, source_group, reading_date, pm25, wind_kmh, rain_mm, temperature_c, humidity_percent
    from city_daily join weather_daily using (city)
    where reading_date = weather_date and pm25 > 0
    order by city, source_group, reading_date
"""


def features(days):
    """One row per day with what was known that evening, and the next day's PM2.5 as the target."""
    # A full calendar, so "yesterday" is really yesterday and never the day before a gap.
    daily = days.set_index("reading_date").asfreq("D")
    level = np.log(daily["pm25"])
    turn = 2 * np.pi * daily.index.day_of_year.to_numpy() / 365.25
    table = pd.DataFrame(
        {
            "today": level,
            "change": level - level.shift(1),
            "week": level.rolling(7, min_periods=4).mean(),
            "wind": daily["wind_kmh"],
            "rain": np.log1p(daily["rain_mm"]),
            "temperature": daily["temperature_c"],
            "humidity": daily["humidity_percent"],
            "season_sin": np.sin(turn),
            "season_cos": np.cos(turn),
        }
    )
    table["tomorrow"] = level.shift(-1)
    return table.dropna()


def fit(table):
    x = table.drop(columns="tomorrow")
    centre, spread = x.mean(), x.std().replace(0, 1)
    matrix = np.column_stack([np.ones(len(x)), (x - centre) / spread])
    # A small penalty keeps the weights sensible when there are few days to learn from.
    penalty = np.diag([0.0] + [2.0] * x.shape[1])
    weights = np.linalg.solve(matrix.T @ matrix + penalty, matrix.T @ table["tomorrow"])
    return centre, spread, weights


def predict(model, table):
    centre, spread, weights = model
    x = (table.drop(columns="tomorrow") - centre) / spread
    return np.exp(np.column_stack([np.ones(len(x)), x]) @ weights)


def backtest(days):
    """Predict month after month, learning only from days whose answer was already known."""
    table = features(days)
    target_month = (table.index + pd.Timedelta(days=1)).to_period("M")
    results = []
    for month in target_month.unique():
        past, now = table[target_month < month], table[target_month == month]
        if len(past) < MIN_TRAINING_DAYS:
            continue
        results.append(
            pd.DataFrame(
                {
                    "date": now.index + pd.Timedelta(days=1),
                    "actual": np.exp(now["tomorrow"]).to_numpy(),
                    "same_as_today": np.exp(now["today"]).to_numpy(),
                    "model": predict(fit(past), now),
                }
            )
        )
    columns = ["date", "actual", "same_as_today", "model"]
    return pd.concat(results, ignore_index=True) if results else pd.DataFrame(columns=columns)


def answer(db):
    """Average miss in µg/m³ for the model and for simply repeating today's number."""
    rows = []
    for (city, source), days in db.execute(SQL).df().groupby(["city", "source_group"]):
        tested = backtest(days)
        if tested.empty:
            continue
        smog = tested["date"].dt.month.isin(SMOG_MONTHS)
        for period, some in [("October to February", tested[smog]), ("rest of year", tested[~smog])]:
            if some.empty:
                continue
            simple = (some["same_as_today"] - some["actual"]).abs().mean()
            model = (some["model"] - some["actual"]).abs().mean()
            better = f"{(1 - model / simple) * 100:+.0f}%"
            rows.append([city, source, len(some), period, f"{simple:.1f}", f"{model:.1f}", better])
    note = "Errors are the average miss in µg/m³. The simple guess is that tomorrow will be the same as today."
    return rows, note
