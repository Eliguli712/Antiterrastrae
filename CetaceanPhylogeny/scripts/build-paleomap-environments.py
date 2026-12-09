#!/usr/bin/env python3
"""Match PBDB depositional-environment categories to the local fossil map snapshot."""

import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen


ROOT = Path(__file__).resolve().parents[1] / "data/paleomap"
PBDB = "https://paleobiodb.org/data1.2/colls/list.json"
PBDB_GUIDE = "https://escholarship.org/uc/item/9gg7n69f"
CATEGORIES = {"marine": "marine", "freshwater": "fluvial,lacustrine"}
AMBIGUOUS_FRESHWATER = {"fluvial-deltaic indet."}


def load_environment(parameters, category):
    url = f"{PBDB}?{urlencode({**parameters, 'envtype': category})}"
    with urlopen(url, timeout=60) as response:
        data = response.read()
    payload = json.loads(data)
    if payload.get("errors") or payload.get("warnings") or not payload.get("records"):
        raise ValueError(f"PBDB did not return a complete set for {category}.")
    source = {
        "url": url,
        "accessed": payload.get("access_time"),
        "license": payload.get("data_license"),
        "licenseUrl": payload.get("license_url"),
        "sha256": hashlib.sha256(data).hexdigest(),
    }
    environments = {
        row["collection_no"]: row["environment"]
        for row in payload["records"] if row.get("environment")
    }
    return source, environments


def main():
    snapshot = json.loads((ROOT / "occurrences.json").read_text())
    coverage = snapshot["coverage"]
    collection_ids = {record["collectionId"] for record in snapshot["records"]}
    parameters = {
        "base_name": "Cetacea",
        "max_ma": coverage["olderMa"],
        "min_ma": coverage["youngerMa"],
        "time_rule": coverage["timeRule"],
        "show": "env",
        "vocab": "pbdb",
        "limit": "all",
        "datainfo": 1,
    }
    with ThreadPoolExecutor(max_workers=len(CATEGORIES)) as pool:
        marine, freshwater = pool.map(lambda c: load_environment(parameters, c), CATEGORIES.values())
    marine_source, marine_env = marine
    fresh_source, fresh_env = freshwater
    ambiguous = marine_env.keys() & fresh_env.keys()
    marine_ids = sorted(collection_ids & (marine_env.keys() - ambiguous), key=int)
    freshwater_ids = sorted(
        (collection_ids & (fresh_env.keys() - ambiguous))
        - {key for key, value in fresh_env.items() if value in AMBIGUOUS_FRESHWATER},
        key=int,
    )
    output = {
        "schemaVersion": 1,
        "sources": {"marine": marine_source, "freshwater": fresh_source, "documentation": PBDB_GUIDE},
        "classification": {
            "marine": "PBDB marine depositional environment",
            "freshwater": "PBDB fluvial or lacustrine depositional environment. Salinity can be uncertain.",
            "exclusions": "Collections in both categories and explicitly fluvial-deltaic collections.",
        },
        "marine": marine_ids,
        "freshwater": freshwater_ids,
    }
    (ROOT / "habitat-environments.json").write_text(
        json.dumps(output, ensure_ascii=False, separators=(",", ":")) + "\n"
    )
    print(f"{len(marine_ids)} marine and {len(freshwater_ids)} fluvial/lacustrine PBDB collections")


if __name__ == "__main__":
    main()
