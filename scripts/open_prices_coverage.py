"""Coverage audit for Open Prices (ODbL); aggregate report only.
Source: https://huggingface.co/datasets/openfoodfacts/open-prices
No Base44 connection, no uploads, no price changes.
"""
import argparse
import csv
import json
import re
from collections import Counter
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

COLUMNS = (
    "id", "type", "product_code", "price", "price_is_discounted", "price_per",
    "currency", "date", "proof_id", "location_id",
    "location_osm_address_country_code", "location_osm_address_city",
    "location_osm_name",
)
COUNTRIES = {"NO": "NOK", "SE": "SEK"}
BORDER = re.compile(r"str[oö]mstad|nordby|svinesund|t[oö]cksfors|charlottenberg|halden|[åa]rj[aä]ng", re.I)

def gtin(value):
    # Preserve leading zeroes. Only standard GTIN lengths, with valid check digit.
    if not isinstance(value, str) or not re.fullmatch(r"[0-9]{8}|[0-9]{12,14}", value):
        return None
    if len(value) not in (8,12,13,14) or len(set(value)) == 1:
        return None
    checksum = sum(int(d) * (3 if i % 2 == 0 else 1) for i,d in enumerate(reversed(value[:-1])))
    return value if (10-checksum%10)%10 == int(value[-1]) else None

def parsed_date(value):
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError):
        return None

def valid_price(value):
    try:
        p = Decimal(str(value))
        return p.is_finite() and p > 0
    except (InvalidOperation, TypeError, ValueError):
        return False

def coverage(rows, today, catalogue=None):
    counts = {c: Counter() for c in COUNTRIES}
    products = {c: set() for c in COUNTRIES}
    stores = {c: set() for c in COUNTRIES}
    matched = {c: set() for c in COUNTRIES}
    seen = set()
    for row in rows:
        c = str(row.get("location_osm_address_country_code") or "").upper()
        if c not in COUNTRIES:
            continue
        stat = counts[c]
        rid = row.get("id")
        if rid is None or rid in seen:
            stat["missing_or_duplicate_id"] += 1
            continue
        seen.add(rid)
        stat["all_observations"] += 1
        observed = parsed_date(row.get("date"))
        if observed is None or observed > today:
            stat["invalid_or_future_date"] += 1
            continue
        age = (today-observed).days
        if age <= 30:
            stat["last_30_days"] += 1
        if age > 7:
            continue
        stat["last_7_days"] += 1
        code = gtin(row.get("product_code"))
        # A null price_per is allowed by the upstream schema but is not
        # proof of a package price. Count it separately, never approve it.
        gates = {
            "not_product": row.get("type") != "PRODUCT",
            "invalid_gtin": not code,
            "wrong_currency": row.get("currency") != COUNTRIES[c],
            "discount_or_unknown": row.get("price_is_discounted") is not False,
            "invalid_price": not valid_price(row.get("price")),
            "missing_location": not row.get("location_id"),
            "missing_proof": not row.get("proof_id"),
        }
        for reason, failed in gates.items():
            if failed:
                stat["excluded_"+reason] += 1
        if any(gates.values()):
            continue
        basis = row.get("price_per")
        if basis is None or basis == "":
            stat["fresh_unknown_basis_review_only"] += 1
            continue
        if basis != "UNIT":
            stat["excluded_nonunit_basis"] += 1
            continue
        stat["fresh_regular_unit_candidates"] += 1
        products[c].add(code)
        stores[c].add(row["location_id"])
        if BORDER.search(" ".join(str(row.get(k) or "") for k in ("location_osm_address_city","location_osm_name"))):
            stat["border_name_candidates"] += 1
        if catalogue is not None and code in catalogue.get(c,set()):
            matched[c].add(code)
    report = {}
    for c in COUNTRIES:
        report[c] = {k: counts[c][k] for k in ("all_observations","last_30_days","last_7_days","fresh_regular_unit_candidates","border_name_candidates","invalid_or_future_date","missing_or_duplicate_id")}
        report[c].update(unique_fresh_gtins=len(products[c]), unique_fresh_locations=len(stores[c]))
        report[c]["fresh_unknown_basis_review_only"] = counts[c]["fresh_unknown_basis_review_only"]
        report[c]["exclusion_reasons_nonexclusive"] = {k.removeprefix("excluded_"):v for k,v in counts[c].items() if k.startswith("excluded_")}
        if catalogue is not None:
            report[c]["exact_catalogue_gtins"] = len(matched[c])
            report[c]["catalogue_gtins"] = len(catalogue.get(c,set()))
    return {"as_of":today.isoformat(),"source":"Open Prices / Open Food Facts","license":"ODbL-1.0","coverage_only":True,"production_writes":0,"countries":report,
            "notes":"Fresh candidates are not approved import rows. GTIN match is not proof of pack, store, deposit, or price identity. Border matches are name-based, not verified store locations."}

def load_catalogue(path):
    result = {c:set() for c in COUNTRIES}
    with open(path,encoding="utf-8-sig",newline="") as f:
        for p in csv.DictReader(f):
            code = gtin(p.get("barcode"))
            c = p.get("country")
            if code and c in COUNTRIES and not any(str(p.get(k,"")).lower()=="true" for k in ("is_demo","is_sample","is_variant_group","package_uncertain","sold_by_weight")):
                result[c].add(code)
    return result

def parquet_rows(path):
    import pyarrow.parquet as pq
    file = pq.ParquetFile(path)
    missing = set(COLUMNS)-set(file.schema_arrow.names)
    if missing:
        raise ValueError("Missing dataset columns: "+", ".join(sorted(missing)))
    for batch in file.iter_batches(batch_size=4096,columns=list(COLUMNS)):
        yield from batch.to_pylist()

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--parquet",required=True)
    p.add_argument("--as-of",type=date.fromisoformat,required=True)
    p.add_argument("--products",help="Optional local product CSV; never uploaded")
    args=p.parse_args()
    report=coverage(parquet_rows(args.parquet),args.as_of,load_catalogue(args.products) if args.products else None)
    print(json.dumps(report,ensure_ascii=False,indent=2))

if __name__=="__main__":
    main()
