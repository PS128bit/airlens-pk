"""Run every question in analysis/ and write the answers to analysis/RESULTS.md."""

from pathlib import Path

import duckdb

from airlens import forecast, weather_effect

DATABASE = "data/airlens.duckdb"
FOLDER = Path("analysis")


def to_markdown(columns, rows):
    lines = [columns, ["---"] * len(columns), *rows]
    return "\n".join("| " + " | ".join("" if v is None else str(v) for v in line) + " |" for line in lines)


def main():
    parts = ["# Results", "Written by `python -m airlens.report`. PM2.5 is in µg/m³."]
    with duckdb.connect(DATABASE, read_only=True) as db:
        first, last = db.execute("select min(reading_date), max(reading_date) from city_daily").fetchone()
        parts.append(f"Readings from {first} to {last}.")
        for path in sorted(FOLDER.glob("*.sql")):
            sql = path.read_text(encoding="utf-8")
            question = sql.splitlines()[0].removeprefix("-- ")
            answer = db.execute(sql)
            columns = [column[0] for column in answer.description]
            parts += [f"## {question}", to_markdown(columns, answer.fetchall()), f"[Query]({path.name})"]
        for study in (weather_effect, forecast):
            rows, note = study.answer(db)
            code = study.__name__.replace(".", "/") + ".py"
            parts += [f"## {study.QUESTION}", to_markdown(study.COLUMNS, rows), note, f"[Code](../{code})"]
    (FOLDER / "RESULTS.md").write_text("\n\n".join(parts) + "\n", encoding="utf-8")
    print(f"Wrote {FOLDER / 'RESULTS.md'}")


if __name__ == "__main__":
    main()
