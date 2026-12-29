#!/usr/bin/env python3
"""One-time bake of the static OSM basemap for the feasibility visit-order card.

Downloads OpenStreetMap raster tiles, stitches/crops them, and writes
public/maps/london-east-g.png. Bounds must stay in sync with VISIT_MAP in
src/lib/visit-map.ts. Respect OSM tile usage policy (identifying User-Agent,
modest request rate).
"""

from __future__ import annotations

import math
import time
import urllib.request
from io import BytesIO
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "maps" / "london-east-g.png"

HOMES = {
    "salisbury": (43.0012518, -81.2183681),
    "piccadilly": (42.9993985, -81.2346254),
    "princess": (42.9989749, -81.2125748),
    "strand": (43.0020783, -81.2207953),
}

ZOOM = 16
LAT_PAD = 0.0045
LON_PAD = 0.0045
TILE = 256
OUT_W = 1200
UA = (
    "SigmaTourDemo/1.0 (one-time static basemap bake for offline demo; "
    "michael@gianfelice.net)"
)


def latlon_to_global_pixel(lat: float, lon: float, z: int) -> tuple[float, float]:
    n = 2**z
    x = (lon + 180.0) / 360.0 * n * TILE
    lat_rad = math.radians(lat)
    y = (
        (1.0 - math.log(math.tan(lat_rad) + 1.0 / math.cos(lat_rad)) / math.pi)
        / 2.0
        * n
        * TILE
    )
    return x, y


def main() -> None:
    lats = [v[0] for v in HOMES.values()]
    lons = [v[1] for v in HOMES.values()]
    south = min(lats) - LAT_PAD
    north = max(lats) + LAT_PAD
    west = min(lons) - LON_PAD
    east = max(lons) + LON_PAD

    x0, y0 = latlon_to_global_pixel(north, west, ZOOM)
    x1, y1 = latlon_to_global_pixel(south, east, ZOOM)
    tx0, ty0 = int(math.floor(x0 / TILE)), int(math.floor(y0 / TILE))
    tx1, ty1 = int(math.floor((x1 - 1e-9) / TILE)), int(math.floor((y1 - 1e-9) / TILE))

    cols = tx1 - tx0 + 1
    rows = ty1 - ty0 + 1
    mosaic = Image.new("RGB", (cols * TILE, rows * TILE))

    # Prefer the .de tile mirror for baking — tile.openstreetmap.org may return
    # 403 policy PNGs under automated bulk fetch. Attribution remains OSM.
    for ty in range(ty0, ty1 + 1):
        for tx in range(tx0, tx1 + 1):
            url = f"https://tile.openstreetmap.de/{ZOOM}/{tx}/{ty}.png"
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=30) as resp:
                tile = Image.open(BytesIO(resp.read())).convert("RGB")
            mosaic.paste(tile, ((tx - tx0) * TILE, (ty - ty0) * TILE))
            time.sleep(0.2)

    left = int(round(x0 - tx0 * TILE))
    top = int(round(y0 - ty0 * TILE))
    right = int(round(x1 - tx0 * TILE))
    bottom = int(round(y1 - ty0 * TILE))
    cropped = mosaic.crop((left, top, right, bottom))
    out_h = int(round(cropped.height * (OUT_W / cropped.width)))
    final = cropped.resize((OUT_W, out_h), Image.Resampling.LANCZOS)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    final.save(OUT, optimize=True)
    print(f"wrote {OUT} size={final.size}")
    print(
        "VISIT_MAP bounds:",
        {
            "west": round(west, 7),
            "south": round(south, 7),
            "east": round(east, 7),
            "north": round(north, 7),
            "width": OUT_W,
            "height": out_h,
        },
    )


if __name__ == "__main__":
    main()
