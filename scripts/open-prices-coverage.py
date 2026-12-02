"""Offline coverage audit of an Open Prices joined CSV export. No network, no imports."""
import argparse
import csv
import json
from collections import Counter
from datetime import date
from decimal import Decimal, InvalidOperation
import re

COUNTRIES={"NO":"NOK","SE":"SEK"}
REQUIRED={"type","product_code","price","currency","date","location_osm_address_country_code","location_id","proof_id","proof_type","price_is_discounted","price_per","duplicate_of"}

def valid_code(code):
    if not re.fullmatch(r"(?:[0-9]{8}|[0-9]{13}|[0-9]{14})",code):
        return False
    if code.startswith(("02","04","2","00000")):
        return False
    return sum(int(n)*(1 if i%2==0 else 3) for i,n in enumerate(reversed(code)))%10==0

def audit(rows, as_of):
    summaries={c:{"rows":0,"eligible_observations":0,"reasons":Counter(),"products":set(),"stores":set(),"locations":set(),"seen":set()} for c in COUNTRIES}
    for row in rows:
        country=row.get("location_osm_address_country_code","").upper()
        if country not in summaries:
            continue
        s=summaries[country]
        s["rows"]+=1
        code=row.get("product_code","").strip()
        reason=None
        try:
            observed=date.fromisoformat(row.get("date",""))
            amount=Decimal(row.get("price",""))
            age=(as_of-observed).days
        except (ValueError,InvalidOperation):
            reason="invalid_date_or_price"
        if reason is None:
            if not amount.is_finite() or amount<=0:
                reason="invalid_price"
            elif age<0 or age>7:
                reason="outside_7_day_window"
            elif row.get("type")!="PRODUCT" or not valid_code(code):
                reason="not_exact_gtin_product"
            elif row.get("currency")!=COUNTRIES[country]:
                reason="currency_mismatch"
            elif row.get("price_is_discounted","").strip().lower() not in {"false","0"}:
                reason="discount_or_unknown_conditions"
            elif row.get("price_per","").strip():
                reason="unit_price_or_unknown_basis"
            elif row.get("duplicate_of","").strip():
                reason="duplicate_source_row"
            elif not row.get("location_id","").strip() or not row.get("proof_id","").strip() or row.get("proof_type") not in {"PRICE_TAG","RECEIPT"}:
                reason="missing_location_or_supported_proof"
        if reason:
            s["reasons"][reason]+=1
            continue
        key=(code,row["location_id"],row["date"],amount)
        if key in s["seen"]:
            s["reasons"]["duplicate_observation"]+=1
            continue
        s["seen"].add(key)
        s["eligible_observations"]+=1
        s["products"].add(code)
        s["stores"].add(row["location_id"])
        city=row.get("location_osm_address_city","").strip()
        if city:
            s["locations"].add(city.casefold())
    overlap=len(summaries["NO"]["products"] & summaries["SE"]["products"])
    return {"as_of":as_of.isoformat(),"window_days_inclusive":7,"same_gtin_overlap":overlap,"countries":{c:{"rows":s["rows"],"candidate_observations":s["eligible_observations"],"unique_gtins":len(s["products"]),"unique_locations":len(s["stores"]),"unique_cities":len(s["locations"]),"excluded":dict(s["reasons"])} for c,s in summaries.items()},"can_import":False,"note":"Coverage screen only. Dates are observations, not proof of current shelf price. Package, variant, source license, proof and MME review still required."}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_file")
    parser.add_argument("--as-of",required=True,type=date.fromisoformat)
    args=parser.parse_args()
    with open(args.csv_file,encoding="utf-8-sig",newline="") as f:
        rows=csv.DictReader(f)
        missing=REQUIRED-set(rows.fieldnames or [])
        if missing:
            parser.error("Missing columns: "+", ".join(sorted(missing)))
        print(json.dumps(audit(rows,args.as_of),ensure_ascii=False,indent=2))

if __name__=="__main__":
    main()
