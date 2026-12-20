#!/usr/bin/env python3
"""Refresh the isolated INCA data directory; invoked by the existing live job."""
import argparse
import datetime as dt
import gzip
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
from urllib.parse import urlencode
from urllib.request import urlopen

API = "https://dataset.api.hub.geosphere.at/v1/grid/historical/inca-v2-1h-1km"
NAME = re.compile(r"inca-temperature-(\d{10})\.json\.gz$")


def fetch(url, limit):
    with urlopen(url, timeout=16) as response:
        payload = response.read(limit + 1)
    if len(payload) > limit:
        raise ValueError("provider payload exceeded limit")
    return payload


def requested_hours(metadata, now):
    if metadata.get("crs") != "EPSG:31287" or metadata.get("spatial_resolution_m") != 1000:
        raise ValueError("unexpected INCA geometry")
    latest = dt.datetime.fromisoformat(metadata["end_time"])
    if latest.utcoffset() != dt.timedelta(0):
        raise ValueError("unexpected analysis time zone")
    latest = int(latest.timestamp())
    if latest % 3600 or latest > now:
        raise ValueError("unexpected INCA valid time")
    return [t for t in (latest, latest-3600) if 0 <= now-t <= 90*60]


def query(hour):
    instant = dt.datetime.fromtimestamp(hour, dt.timezone.utc).isoformat(timespec="minutes")
    return API+"?"+urlencode(dict(parameters="2t", start=instant, end=instant,
                                 bbox="45.49,8.08,49.49,17.76", output_format="netcdf"))


def publish(archive, now):
    hours = requested_hours(json.loads(fetch(API+"/metadata", 65536)), now)
    missing = [hour for hour in hours if not (archive/f"inca-temperature-{hour}.json.gz").is_file()]
    if missing:
        subprocess.run([sys.executable, "-m", "pip", "install", "--quiet", "netCDF4", "pyproj"], check=True, timeout=80)
    for hour in missing:
        with tempfile.TemporaryDirectory() as tmp:
            src, dst = Path(tmp)/"source.nc", Path(tmp)/"build.json.gz"
            src.write_bytes(fetch(query(hour), 5_000_000))
            subprocess.run([sys.executable, str(Path(__file__).with_name("ingest-inca-temperature.py")),
                            "--source", str(src), "--output", str(dst), "--now", str(now)], check=True, timeout=30)
            with gzip.open(dst, "rt") as decoded:
                if json.load(decoded)["run"] != hour:
                    raise ValueError("provider response did not match requested hour")
            scratch = archive/f"inca-temperature-{hour}.tmp"
            scratch.write_bytes(dst.read_bytes())
            scratch.replace(archive/f"inca-temperature-{hour}.json.gz")
    # Keep a bounded recent inventory; the reader still refuses >90 minutes.
    for path in archive.glob("inca-temperature-*.json.gz"):
        match = NAME.fullmatch(path.name)
        if match and int(match.group(1)) < now-3*3600:
            path.unlink()
    print(f"INCA: {len(missing)} new hours; {len(hours)} eligible hours")


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--archive", required=True, type=Path)
    p.add_argument("--now", type=int, default=int(dt.datetime.now(dt.timezone.utc).timestamp()))
    a = p.parse_args()
    publish(a.archive, a.now)
