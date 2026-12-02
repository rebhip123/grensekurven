"""Read-only Open Food Facts pilot. No Base44 access, no automatic image imports."""
import argparse
import csv
import json
import re
import unicodedata
import time
import urllib.request
import urllib.error
from urllib.parse import urlsplit
from datetime import datetime, timezone

def flagged(value):
    return str(value).strip().lower() in {"true", "1", "yes"}

def valid_gtin(code):
    return bool(re.fullmatch(r"[0-9]{13}", code)) and (
        sum(int(n)*(3 if i % 2 == 0 else 1) for i,n in enumerate(reversed(code[:-1]))) + int(code[-1])
    ) % 10 == 0

def eligible(row):
    code = (row.get("barcode") or "").strip()
    return (
        row.get("country") == "SE" and not (row.get("image_url") or "").strip()
        and not any(flagged(row.get(k)) for k in ("is_demo","is_sample","is_variant_group","package_uncertain","sold_by_weight"))
        and valid_gtin(code)
        and not code.startswith(("02","04","2","00000"))
    )

def candidates(rows):
    selected = {}
    for row in rows:
        if eligible(row):
            code = row["barcode"].strip()
            selected.setdefault(code, []).append({"name":row.get("name",""),"brand":row.get("brand",""),"package_label":row.get("package_label",""),"category":row.get("category","")})
    return selected

def normalized(value):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFKD", str(value or "")).encode("ascii","ignore").decode().lower()).strip()

def food_group(row):
    # Food-only API. Do not spend this pilot on filters, hygiene, or infant
    # formula (separate rights/regulatory review). Unknown foods remain last.
    name = normalized(row.get("name"))
    brand = normalized(row.get("brand"))
    full = " ".join((name, brand, normalized(row.get("category"))))
    if re.search(r"\b(?:kaffefilter\w*|coffee filters?|filterpapper\w*|bryggfilter\w*|bl[o]?j\w*|bleie\w*|v[ao]tservett\w*|wipes|tvattmedel\w*|tandkram\w*|diskmedel\w*|schampo\w*|morsmelkerstatning\w*|modersmjolksersattning\w*|mjolkersattning\w*|tillskottsnaring\w*|tilskuddsblanding\w*|babysemp\w*|infant formula|follow on formula|mme|nan|hipp|semper)\b",full):
        return None
    if (brand == "fanta" and re.search(r"\bcoca cola\b|\bpepsi\b",name)) or (brand in {"coca cola","pepsi"} and re.search(r"\bfanta\b",name)):
        return None
    if re.search(r"\b(?:meat|bacon\w*|notfars\w*|blandfars\w*|kottfars\w*|kyckling\w*|flaskfile\w*|falukorv\w*|salami\w*|kott\w*|entrecote\w*)\b",full):
        return "meat"
    if re.search(r"\b(?:drinks|pepsi\w*|coca cola|cola|fanta|lask\w*|energidryck\w*|red bull|monster)\b",full):
        return "drinks"
    if re.search(r"\b(?:dairy|hushallsost\w*|ost|smor|mozzarella|feta|yoghurt)\b",full):
        return "dairy"
    if re.search(r"\b(?:kaffe\w*|coffee|espresso)\b",full):
        return "coffee"
    if re.search(r"\b(?:barnmat|barngrot|babygrot)\b",full):
        return "baby_food"
    if re.search(r"\b(?:pantry|pasta\w*|havregryn|ris|tomat\w*|mjol|brod)\b",full):
        return "pantry"
    if re.search(r"\b(?:godis|choklad\w*|chips)\b",full):
        return "snacks"
    return "other"

def prioritize(rows):
    """Cross-border barcode overlap first, then diversify food categories.
    Editorial priorities only; not measured popularity or image availability.
    Conflicting identities and non-food/infant formula are held for review.
    """
    selected = candidates(rows)
    norwegian = {(r.get("barcode") or "").strip() for r in rows
        if r.get("country") == "NO" and not any(flagged(r.get(k)) for k in ("is_demo","is_sample","is_variant_group","package_uncertain","sold_by_weight"))}
    groups = ("meat","drinks","baby_food","dairy","coffee","pantry","snacks","other")
    buckets = {g: [] for g in groups}
    overlap = []
    for code, products in sorted(selected.items()):
        assigned = {food_group(p) for p in products}
        if None in assigned or len(assigned) != 1:
            continue
        # Different brand/name for a duplicate GTIN warrants manual identity review.
        if len({(normalized(p["name"]),normalized(p["brand"]),normalized(p["package_label"])) for p in products}) > 1:
            continue
        if code in norwegian:
            overlap.append((code,products))
        else:
            buckets[assigned.pop()].append((code,products))
    ordered = list(overlap)
    # Round-robin across known food groups before miscellaneous candidates.
    while any(buckets[g] for g in groups[:-1]):
        for g in groups[:-1]:
            if buckets[g]:
                ordered.append(buckets[g].pop(0))
    ordered.extend(buckets["other"])
    return dict(ordered)

def assess(code, payload):
    if payload.get("status") != 1:
        return {"status":"not_found"}
    product = payload.get("product") or {}
    if str(product.get("code","")) != code:
        return {"status":"barcode_mismatch"}
    image = product.get("image_front_url") or ""
    try:
        u = urlsplit(image)
        allowed = u.scheme == "https" and u.netloc in {"images.openfoodfacts.org","static.openfoodfacts.org"} and u.path.startswith("/images/products/")
    except ValueError:
        allowed = False
    if not allowed:
        return {"status":"no_valid_front_image"}
    return {"status":"manual_review","candidate_image_url":image,
        "source_url":"https://world.openfoodfacts.org/product/"+code,
        "license":"CC BY-SA (verify image and contributor attribution before reuse)",
        "name_from_source":product.get("product_name"),"brand_from_source":product.get("brands"),
        "quantity_from_source":product.get("quantity"),
        "checked_at":datetime.now(timezone.utc).isoformat()}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_file")
    parser.add_argument("--limit",type=int,default=10)
    parser.add_argument("--lookup",action="store_true",help="explicitly enable external barcode lookups after reviewing license terms")
    parser.add_argument("--contact",default="",help="app contact email for User-Agent (required for live lookups)")
    parser.add_argument("--output",default="image-pilot-review.json")
    args=parser.parse_args()
    if not 1 <= args.limit <= 20:
        parser.error("pilot limit must be 1–20")
    if args.lookup and not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+",args.contact):
        parser.error("valid app contact email required")
    with open(args.csv_file,encoding="utf-8-sig",newline="") as f:
        rows=list(csv.DictReader(f))
        selected=prioritize(rows)
    report={"eligible_unique_barcodes":len(candidates(rows)),"prioritized_food_barcodes":len(selected),"lookup_enabled":args.lookup,"review":[]}
    for code,rows in list(selected.items())[:args.limit]:
        entry={"barcode":code,"local_products":rows,"status":"not_checked"}
        if args.lookup:
            try:
                url=f"https://world.openfoodfacts.org/api/v2/product/{code}?fields=code,product_name,brands,quantity,image_front_url"
                req=urllib.request.Request(url,headers={"User-Agent":f"Grensekurven/0.1 ({args.contact})","Accept":"application/json"})
                with urllib.request.urlopen(req,timeout=15) as response:
                    entry.update(assess(code,json.load(response)))
            except urllib.error.HTTPError as e:
                entry["status"]="not_found" if e.code==404 else f"http_{e.code}"
                if e.code != 404:
                    report["stopped_reason"]=entry["status"]
            except (OSError,ValueError):
                entry["status"]="lookup_failed"
                report["stopped_reason"]="lookup_failed"
        report["review"].append(entry)
        if report.get("stopped_reason"):
            break
        if args.lookup:
            time.sleep(5)
    with open(args.output,"w",encoding="utf-8") as f:
        json.dump(report,f,ensure_ascii=False,indent=2)
    print(f"{len(selected)} prioritized food barcodes; {len(report['review'])} selected; lookup={args.lookup}")

if __name__ == "__main__":
    main()
