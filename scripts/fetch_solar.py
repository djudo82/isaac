import json
import requests
import io
import sys
from statistics import mean
from datetime import datetime, timezone
import time
import os

# Fix Windows terminal encoding (Windows only)
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

def get_bz(override=None, retries=3, delay=2, cache_path='bz-cache.json'):
    if override is not None:
        print(json.dumps({"info": "Using user-supplied Bz override"}))
        return float(override)

    url = "https://services.swpc.noaa.gov/json/solar-wind/mag-7-day.json"
    for attempt in range(retries):
        try:
            res = requests.get(url, timeout=10)
            res.raise_for_status()
            data = res.json()

            values = [float(row[6]) for row in data[-6:]
                      if isinstance(row, list) and len(row) > 6 and row[6] and float(row[6]) < -10]

            if values:
                avg_bz = round(mean(values), 2)
                with open(cache_path, 'w') as f:
                    json.dump({"bz": avg_bz, "timestamp": datetime.now(timezone.utc).isoformat()}, f)
                return avg_bz
            else:
                print(json.dumps({"warning": "No significant negative Bz values found — checking cache"}))
                break
        except Exception as e:
            if attempt < retries - 1:
                time.sleep(delay)
            else:
                print(json.dumps({"error": "Bz fetch failed", "status": 404, "message": str(e)}), file=sys.stderr)
                break

    try:
        with open(cache_path, 'r') as f:
            cached = json.load(f)
            print(json.dumps({"info": "Using cached Bz", "timestamp": cached.get("timestamp")}))
            return float(cached["bz"])
    except:
        print(json.dumps({"critical": "No Bz available. Fallback failed."}), file=sys.stderr)
        return 0

def get_flares(override=None, retries=3, delay=2, cache_path='xflare-cache.json'):
    if override is not None:
        print(json.dumps({"info": "Using user-supplied Xflare override"}))
        return float(override)

    url = "https://services.swpc.noaa.gov/json/goes/primary/xray-flares-latest.json"
    for attempt in range(retries):
        try:
            res = requests.get(url, timeout=10)
            res.raise_for_status()
            flares = res.json()
            x = [float(f['peak_cflux']) for f in flares if f.get('class_type') == 'X']
            if x:
                peak = max(x)
                with open(cache_path, 'w') as f:
                    json.dump({"xflare": peak, "timestamp": datetime.now(timezone.utc).isoformat()}, f)
                return peak
            else:
                print(json.dumps({"warning": "No recent X-flares found — checking cache"}))
                break
        except Exception as e:
            if attempt < retries - 1:
                time.sleep(delay)
            else:
                print(json.dumps({"error": "Xflare fetch failed", "status": 404, "message": str(e)}), file=sys.stderr)
                break

    try:
        with open(cache_path, 'r') as f:
            cached = json.load(f)
            print(json.dumps({"info": "Using cached Xflare", "timestamp": cached.get("timestamp")}))
            return float(cached["xflare"])
    except:
        print(json.dumps({"critical": "No Xflare available. Fallback failed."}), file=sys.stderr)
        return 0

if __name__ == "__main__":
    override_bz = float(sys.argv[1]) if len(sys.argv) > 1 else None
    override_x = float(sys.argv[2]) if len(sys.argv) > 2 else None

    output = {
        "Bz": get_bz(override=override_bz),
        "Xflare": get_flares(override=override_x),
        "updated": datetime.now(timezone.utc).isoformat()
    }
    print(json.dumps(output, indent=2))