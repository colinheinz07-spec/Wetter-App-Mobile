#!/usr/bin/env python3
"""Convert a GeoSphere Austria INCA v2 2 m analysis to a display packet.

python -m pip install numpy netCDF4 pyproj
Input: official single-hour 2t NetCDF from the historical grid endpoint.
Coverage stays within the actual provider cell footprint; nearest native cell,
no interpolation across mountains or extrapolation into masked cells.
"""
import argparse
import base64
import datetime as dt
import gzip
import json
from pathlib import Path

import numpy as np
from netCDF4 import Dataset, num2date
from pyproj import CRS, Transformer

SOURCE = "https://data.hub.geosphere.at/dataset/inca-v2-1h-1km"
MISSING = -32768
GRID = dict(west=8.08, south=45.49, step=.01, nx=969, ny=401, scale=.1, missing=MISSING)


def read(path, generated):
    if path.stat().st_size > 5_000_000:
        raise ValueError("unexpected source size")
    with Dataset(path) as d:
        val = d["2t"]
        if val.dimensions != ("time", "y", "x") or val.shape[0] != 1 or val.units != "degree_Celsius":
            raise ValueError("not a single-hour Celsius 2 m analysis")
        wkt = d[val.grid_mapping].crs_wkt
        crs = CRS.from_wkt(wkt)
        if not wkt.rstrip().endswith('AUTHORITY["EPSG","31287"]]'):
            raise ValueError("wrong INCA coordinate reference system")
        time = d["time"]
        stamp = num2date(time[0], time.units, calendar=time.calendar, only_use_cftime_datetimes=False)
        valid = int(stamp.replace(tzinfo=dt.timezone.utc).timestamp())
        if not 0 < valid <= generated or valid % 3600 or generated-valid > 10800:
            raise ValueError("unusable valid time")
        x, y = [np.asarray(d[k][:], dtype=np.float64) for k in ("x", "y")]
        if not (2 <= len(x) <= 701 and 2 <= len(y) <= 431 and np.all(np.diff(x) == 1000)
                and np.all(np.diff(y) == 1000)):
            raise ValueError("invalid native 1 km grid")
        transform = Transformer.from_crs(4326, crs, always_xy=True)
        for j, i in [(0, 0), (len(y)//2, len(x)//2), (-1, -1)]:
            px, py = transform.transform(float(d["lon"][j,i]), float(d["lat"][j,i]))
            if max(abs(px-x[i]), abs(py-y[j])) > 50:
                raise ValueError("grid projection does not match provider coordinates")
        raw = np.ma.filled(val[0].astype(np.float64), np.nan)
    g = GRID
    longitudes, latitudes = np.meshgrid(g["west"]+np.arange(g["nx"])*g["step"],
                                      g["south"]+np.arange(g["ny"])*g["step"])
    px, py = transform.transform(longitudes, latitudes)
    i = np.floor((px-x[0])/1000+.5).astype(np.int32)
    j = np.floor((py-y[0])/1000+.5).astype(np.int32)
    inside = (i >= 0) & (i < len(x)) & (j >= 0) & (j < len(y))
    values = np.full(i.shape, np.nan)
    values[inside] = raw[j[inside], i[inside]]
    valid_cells = np.isfinite(values) & (values >= -80) & (values <= 65)
    packed = np.full(i.shape, MISSING, dtype="<i2")
    packed[valid_cells] = np.rint(values[valid_cells] * 10).astype("<i2")
    if not valid_cells.any():
        raise ValueError("no valid temperatures")
    return dict(schema=1, product="inca-temperature-map", run=valid, generated=generated, grid=g,
                nativeSpacingM=1000, source="GeoSphere Austria INCA v2", sourceUrl=SOURCE,
                license="CC BY 4.0", validCells=int(valid_cells.sum()),
                nativeValidCells=int(np.isfinite(raw).sum()),
                fields={"temp2": base64.b64encode(packed.tobytes()).decode()})


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--source", type=Path, required=True)
    p.add_argument("--output", type=Path, required=True)
    p.add_argument("--now", type=int, default=int(dt.datetime.now(dt.timezone.utc).timestamp()))
    a = p.parse_args()
    packet = read(a.source, a.now)
    payload = gzip.compress(json.dumps(packet, separators=(",", ":"), allow_nan=False).encode(), mtime=0)
    if len(payload) > 750_000:
        raise ValueError("regional analysis exceeds map transfer budget")
    temp = a.output.with_suffix(".tmp")
    temp.write_bytes(payload)
    temp.replace(a.output)
    print(packet["nativeValidCells"], "native cells,", packet["validCells"], "display cells,", len(payload), "bytes")


if __name__ == "__main__":
    main()
