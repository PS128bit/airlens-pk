import numpy as np
import pandas as pd

from airlens.weather_effect import fit


def test_known_effects_are_recovered_despite_the_season():
    rng = np.random.default_rng(1)
    dates = pd.Series(pd.date_range("2019-10-01", "2025-02-28"))
    dates = dates[dates.dt.month.isin([10, 11, 12, 1, 2])].reset_index(drop=True)
    n = len(dates)
    # January is colder and smoggier. A plain comparison would blame the temperature.
    season = dates.dt.month.map({10: 0, 11: 1, 12: 2, 1: 3, 2: 1})
    days = pd.DataFrame(
        {
            "reading_date": dates,
            "wind_kmh": rng.normal(8, 3, n),
            "rainy": rng.binomial(1, 0.1, n),
            "temperature_c": 25 - 5 * season + rng.normal(0, 2, n),
            "humidity_percent": rng.normal(60, 10, n),
        }
    )
    noise = rng.normal(0, 0.1, n)
    days["pm25"] = 60 * np.exp(0.4 * season - 0.05 * days["wind_kmh"] - 0.3 * days["rainy"] + noise)

    (wind, rain, warmth, humidity), explained = fit(days)
    assert abs(wind[0] - (np.exp(-0.25) - 1) * 100) < 1.5
    assert abs(rain[0] - (np.exp(-0.3) - 1) * 100) < 3
    # Neither of these has a real effect here.
    assert abs(warmth[0]) < 3 and abs(humidity[0]) < 2
    assert wind[1] < wind[0] < wind[2]
    assert 0.5 < explained < 1
