"""Read hourly PM2.5 from the public OpenAQ archive on S3. No API key needed."""

import gzip
import io
import time
import xml.etree.ElementTree as ET

import pandas as pd
import requests

BASE = "https://openaq-data-archive.s3.amazonaws.com/"
# One shared session keeps connections open, which is much faster for thousands of small files.
SESSION = requests.Session()
SESSION.mount("https://", requests.adapters.HTTPAdapter(pool_maxsize=32))

XML_NAMESPACE = "{http://s3.amazonaws.com/doc/2006-03-01/}"


def get(url, params=None, attempts=4):
    """GET with retries, waiting 1, 2, 4... seconds. A 4xx other than 429 fails at once."""
    for attempt in range(attempts):
        try:
            response = SESSION.get(url, params=params, timeout=30)
            if response.status_code != 429 and response.status_code < 500:
                response.raise_for_status()
                return response
            error = requests.HTTPError(f"{response.status_code} from {url}")
        except (requests.ConnectionError, requests.Timeout) as caught:
            error = caught
        if attempt < attempts - 1:
            time.sleep(2**attempt)
    raise error


def parse_listing(xml_text):
    """Return (file paths, token for the next page or None) from an S3 listing."""
    root = ET.fromstring(xml_text)
    keys = [node.text for node in root.iter(f"{XML_NAMESPACE}Key")]
    return keys, root.findtext(f"{XML_NAMESPACE}NextContinuationToken")


def list_files(location_id, year):
    """Return the archive path of every daily file for one monitor and year."""
    params = {
        "list-type": 2,
        "prefix": f"records/csv.gz/locationid={location_id}/year={year}/",
    }
    files = []
    while True:
        keys, token = parse_listing(get(BASE, params).text)
        files += keys
        if token is None:
            return files
        params["continuation-token"] = token


def parse_file(content):
    """Return the PM2.5 rows of one gzipped daily file, values untouched."""
    table = pd.read_csv(io.BytesIO(gzip.decompress(content)))
    table = table[table["parameter"] == "pm25"]
    return pd.DataFrame(
        {
            "location_id": table["location_id"].astype("int64"),
            "sensor_id": table["sensors_id"].astype("int64"),
            # Keep local clock time: every monitor here is at UTC+05:00 all year.
            "measured_at": pd.to_datetime(table["datetime"].str.slice(0, 19)),
            "utc_offset": table["datetime"].str.slice(19),
            "units": table["units"],
            "pm25": table["value"].astype("float64"),
        }
    )


def download(path):
    """Return the PM2.5 rows of one archive file, tagged with the file they came from."""
    return parse_file(get(BASE + path).content).assign(source_file=path)
