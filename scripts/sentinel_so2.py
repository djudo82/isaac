import ee
import os
import json
import sys
from datetime import datetime, timedelta, timezone
from sentinelhub import SHConfig, SentinelHubRequest, DataCollection, MimeType, CRS, BBox, bbox_to_dimensions

# ───── Output Encoding Fix ─────
try:
    sys.stdout.reconfigure(encoding='utf-8')
except Exception:
    pass  # For older versions of Python

# ───── Earth Engine Setup ─────
try:
    ee.Initialize(project='isaac-sentinel')
    EARTH_ENGINE_AVAILABLE = True
except Exception as e:
    print(f"⚠️ Earth Engine init failed: {e}")
    EARTH_ENGINE_AVAILABLE = False

REGION_CONFIG_PATH = "src/data/regions.json"

def load_regions():
    if not os.path.exists(REGION_CONFIG_PATH):
        raise FileNotFoundError(f"Missing {REGION_CONFIG_PATH}")
    with open(REGION_CONFIG_PATH, "r") as f:
        region_data = json.load(f)
    return {
        name: ee.Geometry.Rectangle(bounds)
        for name, bounds in region_data.items()
    }, region_data

def fetch_so2_ee(region_name, geometry):
    dataset = ee.ImageCollection("COPERNICUS/S5P/NRTI/L3_SO2") \
        .filterDate(str(start_date), str(end_date)) \
        .filterBounds(geometry)
    so2_column = dataset.mean().select("SO2_column_number_density")
    stats = so2_column.reduceRegion(
        reducer=ee.Reducer.mean(),
        geometry=geometry,
        scale=10000,
        maxPixels=1e9
    )
    value = stats.getInfo().get("SO2_column_number_density", None)
    return round(value, 6) if value is not None else None

def fetch_so2_sh(region_name, bounds):
    config = SHConfig()
    if not config.sh_client_id or not config.sh_client_secret:
        raise ValueError("❌ Sentinel Hub credentials not set in environment.")

    bbox = BBox(bbox=bounds, crs=CRS.WGS84)
    size = bbox_to_dimensions(bbox, resolution=1000)

    request = SentinelHubRequest(
        data_folder=".",
        evalscript="""
            //VERSION=3
            function setup() {
              return {
                input: ["SO2_column_number_density", "dataMask"],
                output: { bands: 1 }
              };
            }
            function evaluatePixel(sample) {
              return [sample.SO2_column_number_density];
            }
        """,
        input_data=[{
            "type": DataCollection.SENTINEL5P,
            "dataFilter": {
                "timeRange": {
                    "from": f"{start_date}T00:00:00Z",
                    "to": f"{end_date}T23:59:59Z"
                }
            }
        }],
        responses=[{"identifier": "default", "format": MimeType.TIFF}],
        bbox=bbox,
        size=size,
        config=config
    )

    data = request.get_data()
    if not data or not hasattr(data[0], "any") or not data[0].any():
        return None

    mean_val = float(data[0].mean())
    return round(mean_val, 6)

# ───── Use timezone-aware UTC dates ─────
end_date = datetime.now(timezone.utc).date()
start_date = end_date - timedelta(days=7)

# ───── Main Execution ─────
try:
    regions_ee, raw_bounds = load_regions()
    region_arg = sys.argv[1] if len(sys.argv) > 1 else None
    output = {}

    for name in regions_ee:
        if region_arg and name != region_arg:
            continue

        try:
            geom = regions_ee[name]
            bounds = raw_bounds[name]
            result = None
            source = None

            if EARTH_ENGINE_AVAILABLE:
                try:
                    result = fetch_so2_ee(name, geom)
                    source = "Earth Engine" if result is not None else None
                except Exception as e:
                    print(f"⚠️ EE failed for {name}: {e}")

            if result is None:
                print(f"🔁 Trying Sentinel Hub fallback for {name}...")
                try:
                    result = fetch_so2_sh(name, bounds)
                    if result is not None:
                        source = "Sentinel Hub"
                except Exception as e:
                    print(f"❌ SH fallback failed for {name}: {e}")

            output[name] = {
                "value": result,
                "source": source
            }

            print(f"📡 {name} SO₂: {result} mol/m² (via {source or 'Unknown'})")

        except Exception as e:
            output[name] = {"value": None, "source": None}
            print(f"❌ Failed for {name}: {e}")

    os.makedirs("src/data", exist_ok=True)
    with open("src/data/sentinel_so2.json", "w", encoding='utf-8') as f:
        json.dump(output, f, indent=2)

    print("✅ Saved SO₂ data → src/data/sentinel_so2.json")

except Exception as err:
    print(f"❌ Script failed: {err}")
    sys.exit(1)