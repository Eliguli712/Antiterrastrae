"""Prepare source-dated NADI-1 / DATED-1 outlines for map display."""
import argparse
import gzip
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
from zipfile import ZipFile

import shapefile
from pyproj import CRS, Transformer
from shapely.geometry import LineString

WGS84 = CRS.from_epsg(4326)
ARCTIC = CRS.from_proj4("+proj=laea +lat_0=90 +lon_0=0 +datum=WGS84 +units=m")
TOLERANCE_M = 2500


def pack(path, pattern, cases):
    frames = {}
    with ZipFile(path) as archive:
        for name in sorted(archive.namelist()):
            match = re.fullmatch(pattern, name.rsplit("/", 1)[-1], re.I)
            if not match:
                continue
            ka, variant = match.groups()
            crs = CRS.from_wkt(archive.read(name[:-3] + "prj").decode())
            in_map = Transformer.from_crs(crs, ARCTIC, always_xy=True)
            out_map = Transformer.from_crs(ARCTIC, WGS84, always_xy=True)
            reader = shapefile.Reader(shp=BytesIO(archive.read(name)))
            lines = []
            for shape in reader.iterShapes():
                ends = [*shape.parts, len(shape.points)]
                for start, end in zip(ends, ends[1:]):
                    source = shape.points[start:end]
                    if len(source) < 3:
                        continue
                    x, y = in_map.transform(*zip(*source))
                    line = LineString(zip(x,y)).simplify(TOLERANCE_M, preserve_topology=False)
                    if line.is_empty or len(line.coords) < 4:
                        continue
                    # Avoid dropping a visible segment at a projection seam.
                    points = line.segmentize(120000).coords
                    lon, lat = out_map.transform(*zip(*points))
                    lines.append([round(v, 3) for point in zip(lon, lat) for v in point])
            frames.setdefault(float(ka), {})[cases[variant.lower()]] = lines
    return [[ka, variants] for ka, variants in sorted(frames.items())]


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    for name in ("nadi", "dated", "output"):
        cli.add_argument(name, type=Path)
    args = cli.parse_args()
    nadi = pack(args.nadi, r"(\d+(?:\.\d+)?)ka_cal_(MIN|MAX|OPTIMAL)_NADI-1_Dalton_etal_QSR\.shp",
                {"min":"min","max":"max","optimal":"main"})
    dated = pack(args.dated, r"TS(\d+(?:\.\d+)?)_(min|max|mc)\.shp", {"min":"min","max":"max","mc":"main"})
    assert [r[0] for r in nadi] == [n/2 for n in range(2, 51)]
    assert [r[0] for r in dated] == list(range(10, 26))
    sources = [{
        "id":"NADI-1","url":"https://doi.org/10.5281/zenodo.8161764",
        "paper":"https://doi.org/10.1016/j.quascirev.2023.108345","license":"CC BY 4.0",
        "sourceSha256":sha256(args.nadi.read_bytes()).hexdigest(),"frames":nadi,
    },{
        "id":"DATED-1","url":"https://doi.org/10.1594/PANGAEA.848117",
        "paper":"https://doi.org/10.1111/bor.12142","license":"CC BY 3.0",
        "sourceSha256":sha256(args.dated.read_bytes()).hexdigest(),"frames":dated,
    }]
    args.output.write_bytes(gzip.compress(json.dumps({"simplificationM":TOLERANCE_M,"sources":sources},
                            separators=(",",":"),allow_nan=False).encode(),mtime=0))
    print("NADI-1",len(nadi),"DATED-1",len(dated),"bytes",args.output.stat().st_size)
