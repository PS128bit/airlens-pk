import numpy as np
import pandas as pd

from airlens.forecast import backtest


def made_up_days(n=900):
    """Smog that lingers, fades back to normal, and is cleared the day after strong wind."""
    rng = np.random.default_rng(3)
    wind = rng.gamma(4, 2, n)
    level = np.zeros(n)
    for i in range(1, n):
        level[i] = 0.6 * level[i - 1] - 0.08 * (wind[i - 1] - 8) + rng.normal(0, 0.1)
    return pd.DataFrame(
        {
            "reading_date": pd.date_range("2020-01-01", periods=n),
            "pm25": 80 * np.exp(level),
            "wind_kmh": wind,
            "rain_mm": 0.0,
            "temperature_c": rng.normal(20, 5, n),
            "humidity_percent": rng.normal(60, 10, n),
        }
    )


def test_model_beats_repeating_today_when_there_is_something_to_learn():
    tested = backtest(made_up_days())
    simple = (tested["same_as_today"] - tested["actual"]).abs().mean()
    model = (tested["model"] - tested["actual"]).abs().mean()
    assert model < 0.7 * simple


def test_predictions_never_use_the_future():
    days = made_up_days()
    before = backtest(days)
    cut = pd.Timestamp("2021-10-01")
    changed = days.copy()
    changed.loc[changed["reading_date"] >= cut, "pm25"] *= 5
    after = backtest(changed)
    early = before["date"] <= cut
    assert early.sum() > 100
    np.testing.assert_allclose(before.loc[early, "model"], after.loc[early, "model"])


def test_a_missing_day_is_not_skipped_over():
    days = made_up_days().drop(index=500)
    gap = pd.Timestamp("2020-01-01") + pd.Timedelta(days=500)
    dates = set(backtest(days)["date"])
    # The missing day has no answer, and the day after it has no "today" to start from.
    assert gap not in dates and gap + pd.Timedelta(days=1) not in dates
