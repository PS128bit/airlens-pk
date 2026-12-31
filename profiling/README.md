# Profiling

Put the first script here as `profile_monitor.py`.

It should take a location ID and a year, download the daily files into `data/`, and report:

- number of files and rows
- lowest and highest value
- valid hours per day
- how many days have enough valid hours to use, and the rule for "enough"

Lahore's US monitor is location 8664 and Islamabad's is 8634. For Lahore in 2024, expect 353 files and 8,348 rows before cleaning.
