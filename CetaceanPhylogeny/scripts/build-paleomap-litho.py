"""Write two original 1-degree LITHO1.0 NetCDF variables for the web map."""
import argparse
import gzip
from hashlib import sha256
import json
from pathlib import Path

import h5py
import numpy as np


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("netcdf", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    variables = ["asthenospheric_mantle_top_depth", "asthenospheric_mantle_top_vs"]
    fields = []
    with h5py.File(args.netcdf) as source:
        lat, lon = source["latitude"][:], source["longitude"][:]
        assert lat.shape == (180,) and np.all(np.diff(lat) > 0)
        assert np.array_equal(lon, np.arange(-179.5, 180, 1))
        for name in variables:
            values = source[name][:]
            assert values.dtype.kind == "f" and values.shape == (180, 360) and np.isfinite(values).all()
            fields.append({
                "name": name, "units": source[name].attrs["units"].decode(),
                "minimum": float(values.min()), "maximum": float(values.max()),
            })
        with (args.output / "litho10.f32.gz").open("wb") as raw:
            with gzip.GzipFile(filename="", fileobj=raw, mode="wb", mtime=0) as output:
                for name in variables:
                    output.write(source[name][:].astype("<f4", copy=False).tobytes())
    (args.output / "litho10.json").write_text(json.dumps({
        "model": "LITHO1.0 · EarthScope r0.0", "paper": "https://doi.org/10.1002/2013JB010626",
        "dataset": "https://doi.org/10.17611/DP/emc.2020.litho102nc.1",
        "source": "https://data.earthscope.org/archive/seismology/products/emc/netcdf/LITHO1.0.r0.0-n4c.nc",
        "sha256": sha256(args.netcdf.read_bytes()).hexdigest(), "grid": {
            "width": 360, "height": 180, "longitudeStart": -179.5, "longitudeStep": 1,
            "latitudes": lat.tolist(),
        },
        "fields": fields, "encoding": "float32 little-endian, field then latitude then longitude",
    }, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
