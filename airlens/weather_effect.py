"""Estimate how PM2.5 differs on windy, rainy, warm and humid days in the smog months.

Winter is both smoggy and cold, so comparing all days would blame the cold for the whole
season. Each day is therefore compared only with other days of the same month and year.
"""

import numpy as np
import statsmodels.api as sm

QUESTION = "Within the same smog month, how much does PM2.5 differ when the weather changes?"
# Column, the change being described, and the size of that change.
EFFECTS = [
    ("wind_kmh", "wind 5 km/h faster", 5),
    ("rainy", "1 mm of rain or more", 1),
    ("temperature_c", "5 °C warmer", 5),
    ("humidity_percent", "humidity 10 points higher", 10),
]
COLUMNS = ["city", "source_group", "days", "change", "pm25_percent", "likely_range"]
DAYS_LINKED = 7  # smog lingers, so days up to a week apart are not independent evidence

SQL = """
    select city, source_group, reading_date, pm25, wind_kmh, temperature_c, humidity_percent,
        cast(rain_mm >= 1 as int) as rainy
    from city_daily join weather_daily using (city)
    where reading_date = weather_date and month(reading_date) in (10, 11, 12, 1, 2) and pm25 > 0
    order by city, source_group, reading_date
"""


def fit(days):
    """Return (percent, low, high) for each effect, plus the share of daily swings explained."""
    names = [name for name, _, _ in EFFECTS]
    month = days["reading_date"].dt.to_period("M")
    # Logs turn differences into percentages, so a 300 day and a 60 day count alike.
    values = days[names].astype(float).assign(pm25=np.log(days["pm25"]))
    # Subtracting each month's average leaves only differences between days of that month.
    values -= values.groupby(month).transform("mean")
    model = sm.OLS(values["pm25"], values[names])
    # The month averages were estimated too, so they count against the degrees of freedom.
    model.df_resid = len(days) - month.nunique() - len(names)
    result = model.fit(cov_type="hac-panel", cov_kwds={"groups": month.factorize()[0], "maxlags": DAYS_LINKED})
    ranges = result.conf_int()
    effects = []
    for name, _, size in EFFECTS:
        logs = np.array([result.params[name], *ranges.loc[name]]) * size
        effects.append(tuple(float(x) for x in (np.exp(logs) - 1) * 100))
    return effects, float(result.rsquared)


def answer(db):
    """Return the table rows and one sentence per group on how much the weather explains."""
    rows, notes = [], []
    for (city, source), days in db.execute(SQL).df().groupby(["city", "source_group"]):
        effects, explained = fit(days)
        for (_, label, _), (percent, low, high) in zip(EFFECTS, effects, strict=True):
            rows.append([city, source, len(days), label, f"{percent:+.0f}%", f"{low:+.0f}% to {high:+.0f}%"])
        notes.append(f"{city} {source}: {explained:.0%}")
    return rows, "Share of the day-to-day swings that goes with these four: " + ", ".join(notes) + "."
