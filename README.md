# airlens-pk

Daily PM2.5 pipeline and dashboard for Lahore and Islamabad, with checks on how reliable each reading is.

**Status:** in progress. Step 1, profiling the monitors, is under way.

## The question

How much can we trust the smog numbers? The US diplomatic monitors in both cities stopped reporting in March 2025, and community monitors took over from late May 2025. This project measures how usable each source is before drawing any conclusions from it.

## Setup (Windows)

```
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

## Layout

| Folder | Contents |
| --- | --- |
| `profiling/` | Scripts that check how usable each monitor is |
| `data/` | Downloaded files, not stored in git |

## Data

Readings come from [OpenAQ](https://openaq.org), which collects them from the original providers.
