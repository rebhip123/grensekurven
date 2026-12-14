"""Read-only validation of manually reviewed or authorized structured offer cards.
No website access, automatic approvals, database writes or product matching.
Prices and conditions are preserved; no assumption that absence of a badge
proves the absence of a condition.
"""
import argparse
import json
import re
from datetime import date
from decimal import Decimal, InvalidOperation
from urllib.parse import urlsplit

SOURCES = {
    "maximat_nordby": "www.maximatnordby.se",
    "nordby_supermarket": "www.nordbysupermarket.se",
}
BASES = {"package", "kg", "hg", "bundle"}
FIELDS = {
    "source", "source_url", "title", "brand", "description",
    "price_major", "price_minor", "currency", "basis",
    "quantity", "unit", "bundle_count", "min_packages", "max_packages",
    "app_required", "deposit_extra", "variant_group", "conditions",
    "valid_until", "observed_on", "complete_review",
}

def positive(value):
    try:
        n = Decimal(str(value))
        return n if n.is_finite() and n > 0 else None
    except (InvalidOperation, ValueError, TypeError):
        return None

def integer(value):
    return value if type(value) is int and 1 <= value <= 1000 else None

def day(value):
    try:
        return date.fromisoformat(value) if isinstance(value,str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}",value) else None
    except ValueError:
        return None

def valid_url(value, source):
    if not isinstance(value,str) or source not in SOURCES:
        return False
    try:
        url=urlsplit(value)
        return url.scheme=="https" and url.netloc==SOURCES[source] and url.path.rstrip("/") == "/ukens-tilbud" and not url.fragment and (not url.query or re.fullmatch(r"page=[1-9]\d?",url.query))
    except ValueError:
        return False

def validate(row, today):
    errors=[]
    if not isinstance(row,dict):
        return {"status":"blocked","reasons":["invalid_card"],"automatic_write":False}
    if set(row)!=FIELDS:
        errors.append("unknown_or_missing_fields")
    if not valid_url(row.get("source_url"),row.get("source")):
        errors.append("unknown_source")
    if any(not isinstance(row.get(k),str) or not row[k].strip() for k in ("title","description")):
        errors.append("missing_identity_text")
    if row.get("currency")!="SEK":
        errors.append("wrong_currency")
    major,minor=row.get("price_major"),row.get("price_minor")
    price=None
    if isinstance(major,str) and isinstance(minor,str) and re.fullmatch(r"\d{1,5}",major) and re.fullmatch(r"\d{2}",minor):
        price=positive(major+"."+minor)
    if price is None:
        errors.append("invalid_price")
    until,observed=day(row.get("valid_until")),day(row.get("observed_on"))
    if until is None or observed is None or observed>today or until<today or until<observed or (until-observed).days>31:
        errors.append("expired_or_invalid_dates")
    if row.get("complete_review") is not True:
        errors.append("incomplete_card_review")
    for k in ("app_required","deposit_extra","variant_group"):
        if type(row.get(k)) is not bool:
            errors.append("unknown_"+k)
    conditions=row.get("conditions")
    if not isinstance(conditions,list) or any(not isinstance(x,str) or not x.strip() for x in conditions):
        errors.append("unknown_conditions")
    basis=row.get("basis")
    if basis not in BASES:
        errors.append("unknown_price_basis")
    minimum,maximum,bundle=row.get("min_packages"),row.get("max_packages"),row.get("bundle_count")
    if integer(minimum) is None or (maximum is not None and (integer(maximum) is None or (integer(minimum) and maximum<minimum))):
        errors.append("invalid_purchase_limits")
    if basis=="bundle":
        if integer(bundle) is None or bundle<2 or bundle!=minimum:
            errors.append("invalid_bundle")
    elif bundle is not None:
        errors.append("unexpected_bundle")
    if basis in ("package","bundle"):
        if positive(row.get("quantity")) is None or row.get("unit") not in ("g","kg","ml","cl","l","stk"):
            errors.append("unknown_package_quantity")
    # Text is an additional veto, not evidence of completeness. Avoid losing
    # restrictions when a card contains words inconsistent with structured fields.
    description=" ".join([str(row.get("title","")),str(row.get("description","")),str(conditions or [])]).lower()
    if re.search(r"\b(?:appdeal|app-bruker|appbruker|medlem)",description) and row.get("app_required") is not True:
        errors.append("unrecorded_membership")
    if re.search(r"\b(?:maks|max)\b",description) and maximum is None:
        errors.append("unrecorded_limit")
    if re.search(r"\b\d+\s+for\b",description) and basis!="bundle":
        errors.append("unrecorded_bundle")
    if re.search(r"\+\s*pant|\bpluss pant\b",description) and row.get("deposit_extra") is not True:
        errors.append("unrecorded_deposit")
    if re.search(r"\b(?:flere|ulike)\s+(?:smaker|varianter)",description) and row.get("variant_group") is not True:
        errors.append("unrecorded_variant_group")
    if re.search(r"\bpr\.?\s*kg\b",description) and basis!="kg":
        errors.append("unrecorded_kg_basis")
    if re.search(r"\bpr\.?\s*hg\b",description) and basis!="hg":
        errors.append("unrecorded_hg_basis")
    result={"status":"blocked" if errors else "review_only","reasons":errors,"automatic_write":False}
    if not errors:
        result["candidate"]={**row,"price_sek":str(price),"price_per_kg_sek":str(price*10 if basis=="hg" else price) if basis in ("kg","hg") else None,
           "conditional":bool(row["app_required"] or row["deposit_extra"] or row["variant_group"] or minimum!=1 or maximum is not None or conditions or basis=="bundle")}
    return result

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--cards",required=True)
    p.add_argument("--as-of",required=True,type=date.fromisoformat)
    args=p.parse_args()
    with open(args.cards,encoding="utf-8") as f:
        rows=json.load(f)
    if not isinstance(rows,list):
        raise ValueError("Expected list of structured cards")
    print(json.dumps([validate(row,args.as_of) for row in rows],ensure_ascii=False,indent=2))

if __name__=="__main__":
    main()
