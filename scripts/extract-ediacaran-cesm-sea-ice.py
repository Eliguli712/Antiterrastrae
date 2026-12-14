#!/usr/bin/env python3
"""Package original annual CAM fractions and wind stress from Liu et al. (2025).

Input filenames are the NetCDF names listed at https://zenodo.org/records/14828797.
Run with NumPy and SciPy. The native float32 fields retain their grid and precision.
"""

import argparse
from base64 import b64encode
from hashlib import file_digest
import json
from pathlib import Path

import numpy as np
from scipy.io import netcdf_file


CHECKSUMS = {
    580: "3d55100d2e7d087cee97498a2d0be586",
    575: "223446fe479571d156bb44087d0e40b2",
    570: "7b395c2232ba064d95db07500e035892",
    565: "349002c2871babcd72a817d91955326c",
    560: "1fbd1a135a2532b31221b4946ef35cf6",
}
FIELD_NAMES = {"ice": "ICEFRAC", "land": "LANDFRAC", "ocean": "OCNFRAC"}
STRESS_NAMES = {"stressEast": "TAUX", "stressNorth": "TAUY"}
DATA_RECORD = "https://doi.org/10.5281/zenodo.14828797"
CAM_SOURCE = "https://docs.cesm.ucar.edu/models/cesm1/browser/html_code/cam/"


def read_frame(directory, age, checksum):
    filename = f"{age}Ma_co2_35.meanAtm.ann.nc"
    path = directory / filename
    with path.open("rb") as stream:
        actual = file_digest(stream, "md5").hexdigest()
    if actual != checksum:
        raise ValueError(f"Source checksum does not match the archive for {filename}")

    with netcdf_file(path, mmap=False) as dataset:
        variables = dataset.variables
        if dataset.case.decode() != f"{age}Ma_co2_35":
            raise ValueError(f"Unexpected model case in {filename}")
        if not np.allclose(variables["co2vmr"][:], 35e-6, atol=1e-10, rtol=0):
            raise ValueError(f"Unexpected CO₂ forcing in {filename}")
        longitude = variables["lon"][:]
        latitude = variables["lat"][:]
        gaussian_weights = variables["gw"][:]
        longitude_step = float(longitude[1] - longitude[0])
        if not np.allclose(np.diff(longitude), longitude_step, rtol=0, atol=1e-9):
            raise ValueError("Unexpected nonuniform longitude spacing")

        # CAM provides Gaussian quadrature weights, not corner coordinates.
        # Use latitude bands with those same area weights in the browser.
        edges = np.degrees(np.arcsin(np.clip(np.r_[0, gaussian_weights.cumsum()] - 1, -1, 1)))
        edges[[0, -1]] = [-90, 90]
        grid = {
            "width": len(longitude),
            "height": len(latitude),
            "longitude": longitude.tolist(),
            "latitude": latitude.tolist(),
            "latitudeEdges": edges.tolist(),
            "longitudeStep": longitude_step,
        }
        frame = {"age": age, "sourceFile": filename, "sourceMd5": checksum}
        arrays = {}
        for output_name, input_name in FIELD_NAMES.items():
            variable = variables[input_name]
            if variable.dimensions != ("time", "lat", "lon") or variable.units != b"fraction":
                raise ValueError(f"Unexpected dimensions or units for {input_name}")
            values = variable[0].astype("<f4", copy=False)
            if not np.isfinite(values).all() or values.min() < 0 or values.max() > 1.000001:
                raise ValueError(f"Invalid fractions in {input_name}")
            arrays[output_name] = values
            frame[output_name] = b64encode(values.tobytes(order="C")).decode("ascii")

        if np.max(np.abs(sum(arrays.values()) - 1)) > 0.00101:
            raise ValueError(f"Model surface fractions fail area closure at {age} Ma")

        for output_name, input_name in STRESS_NAMES.items():
            variable = variables[input_name]
            if (
                variable.dimensions != ("time", "lat", "lon")
                or variable.units != b"N/m2"
                or variable.cell_methods != b"time: mean"
            ):
                raise ValueError(f"Unexpected dimensions, units or cell methods for {input_name}")
            # CAM records the stress on the atmosphere. Reverse the sign to
            # express the force exerted by the atmosphere on the surface.
            values = np.negative(variable[0], dtype=np.float32).astype("<f4", copy=False)
            if not np.isfinite(values).all():
                raise ValueError(f"Invalid stress in {input_name}")
            frame[output_name] = b64encode(values.tobytes(order="C")).decode("ascii")

        frame["globalAreaFraction"] = float(
            np.sum(gaussian_weights[:, None] * arrays["ice"], dtype=np.float64)
            / (len(longitude) * gaussian_weights.sum())
        )
        return grid, frame


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("netcdf_directory", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()

    grid = None
    frames = []
    for age, checksum in CHECKSUMS.items():
        native_grid, frame = read_frame(args.netcdf_directory, age, checksum)
        if grid is not None and grid != native_grid:
            raise ValueError("The input slices do not share the same CAM grid")
        grid = native_grid
        frames.append(frame)

    fields = {key: {"netcdf": value, "units": "fraction of model grid cell"} for key, value in FIELD_NAMES.items()}
    fields.update({
        key: {"netcdf": value, "units": "N/m²", "cellMethods": "time: mean", "scale": -1}
        for key, value in STRESS_NAMES.items()
    })
    asset = {
        "source": DATA_RECORD,
        "paper": "https://doi.org/10.1038/s41467-025-58936-7",
        "license": "https://creativecommons.org/licenses/by/4.0/",
        "model": "CESM 1.2.2 (CAM archived annual means)",
        "coordinateFrame": "Liu et al. continental configurations with true polar wander",
        "co2Ppm": 35,
        "encoding": "base64 float32 little-endian, latitude-major rows, longitude-contiguous",
        "fields": fields,
        "oceanDefinition": "Open ocean surface fraction. It excludes land and sea ice.",
        "stressDefinition": (
            "Annual mean atmospheric stress on the surface, eastward and northward positive. "
            "The sign of the archived CAM atmosphere-side stress is reversed to match downward momentum transfer. "
            "CAM surface stress is a merged ocean, sea ice and land field."
        ),
        "stressConventionSources": [CAM_SOURCE + filename for filename in ("atm_comp_mct.F90.html", "cam_diagnostics.F90.html")],
        "latitudeEdgeDefinition": "Area-equivalent display cell edges from the native Gaussian quadrature weights.",
        "grid": grid,
        "frames": frames,
    }
    args.output.write_text(json.dumps(asset, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
