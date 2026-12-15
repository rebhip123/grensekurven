"""Read-only grocery price audit. Run with three current CSV exports.
No HTTP, Base44 client, credentials, production writes or permission assumptions.
"""
import argparse
import csv
import json
import re
from collections import Counter
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation
from pathlib import Path
from urllib.parse import urlsplit

SOURCES = {
    "meny": ("NO", "NOK", {"meny.no", "www.meny.no"}, "permission_unverified"),
    "oda": ("NO", "NOK", {"oda.com", "www.oda.com"}, "permission_unverified"),
    "mathem": ("SE", "SEK", {"mathem.se", "www.mathem.se"}, "permission_unverified"),
}
REFRESH_BUDGET = {"SE": 22, "NO": 8}

PRIORITY = re.compile(r"kjøttdeig|nötfärs|kyllingfil|kycklingfil|bacon|jarlsberg|norvegia|gräddost|gouda|kaffe|coffee|espresso|pepsi|coca.cola|monster", re.I)

def group(product):
    text = product["name"] + " " + product["brand"]
    if re.search(r"pizza|lasagn|suppe|soppa|godis|godteri|sjokolade|choklad", product["name"], re.I):
        return "other"
    for label, pattern in (
        ("mince", r"kjøttdeig|nötfärs|karbonadedeig"),
        ("chicken", r"kyllingfil|kycklingfil"),
        ("bacon", r"bacon"),
        ("cheese", r"jarlsberg|norvegia|gräddost|gouda|mozzarella|brie|cheddar|färskost|fetaost|\bost\b"),
        ("cola", r"pepsi|coca.cola"),
        ("energy", r"monster|red bull"),
        ("coffee", r"kaffe|coffee|espresso"),
    ):
        if re.search(pattern, text, re.I):
            return label
    return "other"

def read_csv(path):
    with open(path, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))

def day(value):
    try:
        return date.fromisoformat(value[:10])
    except (ValueError, TypeError):
        return None

def yes(value):
    return value == "true"

def index_unique(rows):
    result = {}
    for row in rows:
        key = row["id"]
        if not key or key in result:
            raise ValueError("Missing or duplicate row ID")
        result[key] = row
    return result

def positive(value):
    try:
        n = Decimal(value)
        return n.is_finite() and n > 0
    except (InvalidOperation, TypeError):
        return False

def plan_refresh(eligible, current, today):
    """Review queue only: a due date is not permission to fetch or write."""
    scopes = {}
    for row in current:
        # A newer or conflicting current row must not be silently ignored.
        key = (row["product_id"], row["source"], row["store_id"])
        scopes.setdefault(key, []).append(row)
    by_id = {row["observation_id"]: row for row in eligible}
    due = {"NO": [], "SE": []}
    summary = Counter()
    for rows in scopes.values():
        if not any(row["id"] in by_id for row in rows):
            continue
        # Multiple current observations in this scope need reconciliation,
        # not another fetch. Never promote an old eligible observation.
        if len(rows) != 1:
            summary["ambiguous_current_scope"] += 1
            continue
        row = by_id.get(rows[0]["id"])
        if row is None:
            continue
        priority = row["group"] != "other" or row["priority"]
        interval = (7 if priority else 14) if row["country"] == "SE" else (14 if priority else 30)
        confirmed = day(row["confirmed_at"])
        next_due = confirmed + timedelta(days=interval)
        if next_due > today:
            summary["not_due"] += 1
            continue
        due[row["country"]].append({**row, "interval_days": interval,
            "due_date": next_due.isoformat(), "overdue_days": (today-next_due).days,
            "automatic_fetch": False, "automatic_write": False,
            "queue_status": "review_only_source_permission_unverified"})
    selected = []
    for country in ("SE", "NO"):
        # Oldest due date wins, then approved pairs; one source/store
        # candidate per product per batch to spread coverage.
        ordered = sorted(due[country], key=lambda x: (
            x["due_date"], not x["approved_pair"], x["interval_days"],
            x["product_id"], x["source"], x["store_id"], x["observation_id"]))
        seen = set()
        for row in ordered:
            if row["product_id"] in seen:
                continue
            seen.add(row["product_id"])
            selected.append(row)
            if len(seen) >= REFRESH_BUDGET[country]:
                break
    return {"mode": "review_only", "budget_per_country": dict(REFRESH_BUDGET),
        "selected_by_country": dict(Counter(x["country"] for x in selected)),
        "due_by_country": {c:len(rows) for c, rows in due.items()},
        "selected": len(selected), "automatic_fetch_count": 0,
        "not_due": summary["not_due"],
        "ambiguous_current_scope": summary["ambiguous_current_scope"],
        "entries": selected}

def audit(products, observations, matches, today):
    by_id = index_unique(products)
    index_unique(observations)
    index_unique(matches)
    approved = {m[k] for m in matches if m["status"] == "approved" and not yes(m["is_sample"]) for k in ("no_product_id", "se_product_id")}
    current = [o for o in observations if yes(o["is_current"]) and not yes(o["is_demo"]) and not yes(o["is_sample"])]
    ages = Counter()
    expired = []
    eligible = []
    blocked = Counter()
    for o in current:
        confirmed = day(o["confirmed_at"])
        age = (today - confirmed).days if confirmed else None
        ages["unknown_or_future" if age is None or age < 0 else "0_7" if age <= 7 else "8_30" if age <= 30 else "over_30"] += 1
        until = day(o["valid_until"])
        if until and until < today:
            expired.append(o["id"])
        p = by_id.get(o["product_id"])
        s = SOURCES.get(o["source"])
        if not s:
            blocked["other_source"] += 1
            continue
        if not p or any(yes(p[k]) for k in ("is_demo","is_sample","package_uncertain","is_variant_group","sold_by_weight")):
            blocked["product_identity"] += 1
            continue
        country, currency, hosts, permission = s
        if (p["country"] != country or o["store_country"] != country or o["currency"] != currency or
            o["channel"] != "online" or not o["store_id"] or o["price_type"] != "regular" or o["price_basis"] != "package" or
            o["min_packages"] not in ("","1") or o["max_packages"] or o["conditions"] or
            o["membership_required"] not in ("","false") or o["deposit_extra"] not in ("","false") or
            o["valid_from"] or o["valid_until"]):
            blocked["conditional_or_not_standard_package"] += 1
            continue
        if not positive(o["price"]) or not positive(p["quantity"]) or p["unit"] not in ("g","kg","ml","cl","l","stk","st") or age is None or age < 0:
            blocked["invalid_price_quantity_or_date"] += 1
            continue
        url = urlsplit(o["source_url"])
        if (url.scheme != "https" or url.hostname not in hosts or url.username or url.password or url.netloc not in hosts or
            url.query or url.fragment or not re.search(r"^/varer/.+-\d{8,14}$" if o["source"] == "meny" else r"^/(?:no|se)/products/\d+-[^/]+/?$", url.path)):
            blocked["unverified_product_link"] += 1
            continue
        eligible.append({
            "product_id":p["id"],"observation_id":o["id"],"name":p["name"],"brand":p["brand"],"country":country,
            "quantity":p["quantity"],"unit":p["unit"],"barcode":p["barcode"],"package_label":p["package_label"],
            "source":o["source"],"source_url":o["source_url"],"store_id":o["store_id"],"currency":currency,
            "previous_price":o["price"],"confirmed_at":o["confirmed_at"],"age_days":age,
            "approved_pair":p["id"] in approved,"priority":bool(PRIORITY.search(p["name"]+" "+p["brand"])),
            "status":permission,"automatic_fetch":False,"group":group(p),
        })
    # 15 unique existing products per country. Prefer priority products already
    # in approved pairs, then oldest observations. No new product creation.
    selected = []
    for country in ("NO","SE"):
        seen = set()
        candidates = sorted((x for x in eligible if x["country"] == country),
            key=lambda x:(not (x["priority"] and x["approved_pair"]),not x["approved_pair"],not x["priority"],-x["age_days"],x["product_id"],x["observation_id"]))
        group_order = ("mince","chicken","bacon","cheese","cola","coffee","energy","other")
        for _ in range(4):
            for label in group_order:
                x = next((x for x in candidates if x["group"] == label and x["product_id"] not in seen), None)
                if x is not None:
                    seen.add(x["product_id"])
                    selected.append(x)
                if len(seen) == 15:
                    break
            if len(seen) == 15:
                break
    return {"as_of":today.isoformat(),"mode":"read_only","production_writes":0,"network_requests":0,
        "counts":{"products":len(products),"observations":len(observations),"matches":len(matches),"current_non_demo":len(current),"age":dict(ages),
            "expired_current":len(expired),"eligible_observations":len(eligible),"selected":len(selected)},
        "excluded":dict(blocked),"expired_observation_ids":expired,
        "sources":{k:{"permission":v[3],"automatic_fetch":False} for k,v in SOURCES.items()},"pilot":selected,"refresh_queue":plan_refresh(eligible,current,today)}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--products",required=True)
    parser.add_argument("--observations",required=True)
    parser.add_argument("--matches",required=True)
    parser.add_argument("--as-of",required=True,type=date.fromisoformat)
    parser.add_argument("--output",required=True)
    args=parser.parse_args()
    report=audit(read_csv(args.products),read_csv(args.observations),read_csv(args.matches),args.as_of)
    Path(args.output).write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(report["counts"],ensure_ascii=False))

if __name__ == "__main__":
    main()
