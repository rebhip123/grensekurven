"""Offline review of missing product images, recovered from the old image pilot.

Never opens a URL, changes a catalogue, or produces approved import rows.
"""
import argparse
import csv
import json
import re
import unicodedata
from collections import Counter, defaultdict
from decimal import Decimal, InvalidOperation
from pathlib import Path
from urllib.parse import urlsplit

FLAGS = ("is_demo", "is_sample", "is_variant_group", "package_uncertain", "sold_by_weight")
REQUIRED = {"id", "name", "brand", "country", "barcode", "image_url",
            "quantity", "unit", "pack_count", "package_label", *FLAGS}
PRIORITY = re.compile(r"pepsi|coca.cola|bacon|nötfärs|blandfärs|köttfärs|kjøttdeig|"
                      r"kyckling|kylling|ost|cheese|kaffe|coffee|monster|libero|pampers|"
                      r"blöj|bleier|nan pro|hipp|havre|oats", re.I)


def field(row, key):
    return str(row.get(key) or "").strip()


def flagged(value):
    return str(value or "").strip().lower() not in {"", "false", "0", "no"}


def valid_gtin(code):
    # Preserve leading zeros and reject the former pilot's restricted prefixes.
    return (bool(re.fullmatch(r"[0-9]{13}", code)) and len(set(code)) > 1
            and not code.startswith(("02", "04", "2", "00000"))
            and (sum(int(n) * (3 if i % 2 == 0 else 1)
                     for i, n in enumerate(reversed(code[:-1]))) + int(code[-1])) % 10 == 0)


def norm(value):
    # Avoid fuzzy or translated name matches; keep numbers and variant words.
    return " ".join(unicodedata.normalize("NFKC", value).casefold().split())


def package(row):
    unit = field(row, "unit").lower()
    factors = {"g": ("g", 1), "kg": ("g", 1000), "ml": ("ml", 1),
               "l": ("ml", 1000), "stk": ("stk", 1), "st": ("stk", 1)}
    if unit not in factors:
        return None
    try:
        amount = Decimal(field(row, "quantity"))
        if not amount.is_finite() or amount <= 0:
            return None
        basis, factor = factors[unit]
        count = field(row, "pack_count")
        if count:
            count = Decimal(count)
            if not count.is_finite() or count <= 0 or count != count.to_integral_value():
                return None
            pack = ("count", int(count))
        else:
            # Unknown count is not assumed to mean a single pack.
            label = norm(field(row, "package_label"))
            if not label:
                return None
            pack = ("label", label)
        return (basis, amount * factor, pack)
    except InvalidOperation:
        return None


def basic(row):
    return (field(row, "id") and field(row, "name") and field(row, "country") in {"NO", "SE"}
            and not any(flagged(row.get(k)) for k in FLAGS))


def source_link(url, *, image=False):
    try:
        parts = urlsplit(url)
        if parts.scheme != "https" or parts.username or parts.password or parts.port:
            return False
        if image:
            return (parts.hostname in {"images.openfoodfacts.org", "static.openfoodfacts.org"}
                    and parts.path.startswith("/images/products/"))
        return (parts.hostname in {"world.openfoodfacts.org", "no.openfoodfacts.org", "se.openfoodfacts.org"}
                and parts.path.startswith("/product/"))
    except ValueError:
        return False


def donor_metadata(row):
    # Only recorded, attributed Open Food Facts photos qualify for this queue.
    # The historical note and contributor must be rechecked before publication.
    return (field(row, "image_source") == "openfoodfacts"
            and source_link(field(row, "image_url"), image=True)
            and source_link(field(row, "image_source_url"))
            and bool(re.fullmatch(r"CC BY-SA (?:3\.0|4\.0)", field(row, "image_license"), re.I))
            and all(field(row, k) for k in ("image_credit", "image_checked_at", "image_note")))


def identity(row):
    name, brand = norm(field(row, "name")), norm(field(row, "brand"))
    pack = package(row)
    return (name, brand, pack) if name and brand and pack else None


def candidate_basis(target, donor):
    if package(target) is None or package(target) != package(donor):
        return None
    a, b = field(target, "barcode"), field(donor, "barcode")
    if (a and not valid_gtin(a)) or (b and not valid_gtin(b)) or (a and b and a != b):
        return None
    # Different explicit brands are contradictory even when the barcode agrees.
    brands = [norm(field(r, "brand")) for r in (target, donor)]
    if all(brands) and brands[0] != brands[1]:
        return None
    if a and a == b:
        return "same_gtin_and_pack"
    if identity(target) and identity(target) == identity(donor):
        return "same_name_brand_and_pack"
    return None


def summary(row):
    return {k: field(row, k) for k in ("id", "country", "name", "brand", "category", "barcode",
                                        "quantity", "unit", "package_label", "pack_count")}


def report(rows, limit=20):
    if not 1 <= limit <= 20:
        raise ValueError("review limit must be 1–20")
    ids = Counter(field(r, "id") for r in rows if field(r, "id"))
    valid = [r for r in rows if basic(r) and ids[field(r, "id")] == 1]
    donors = [r for r in valid if donor_metadata(r) and package(r)]
    seen = {field(r, "barcode") for r in valid if field(r, "country") == "NO"}
    local, external, name_review, blocked = [], defaultdict(list), [], 0
    stats = {c: {"products": sum(field(r, "country") == c for r in rows),
                 "stored_image": sum(field(r, "country") == c and bool(field(r, "image_url"))
                                     for r in rows)} for c in ("NO", "SE")}
    for target in valid:
        if field(target, "image_url"):  # preserve all existing image fields
            continue
        if field(target, "image_source") == "blocked":
            blocked += 1
            continue  # don't silently undo a previous negative review
        options = []
        for donor in donors:
            basis = candidate_basis(target, donor)
            if basis:
                options.append((basis, donor))
        if options:
            # Do not select a photo if the candidate donors disagree on the URL.
            photos = {field(d, "image_url") for _, d in options}
            local.append({
                "target": summary(target),
                "status": "manual_review" if len(photos) == 1 else "conflicting_images_review",
                "donors": [{"basis": basis, "product": summary(d),
                            "evidence": {k: field(d, k) for k in
                                           ("image_url", "image_source_url", "image_license",
                                            "image_credit", "image_checked_at", "image_note")}}
                           for basis, d in options],
            })
        elif field(target, "country") == "SE" and valid_gtin(field(target, "barcode")) and package(target):
            external[field(target, "barcode")].append(summary(target))
        else:
            # Manual identity research, not a guessed barcode or a request.
            name_review.append(summary(target))
    def rank(products):
        return (not any(PRIORITY.search(p["name"] + " " + p["brand"]) for p in products),
                products[0]["id"])
    local.sort(key=lambda x: (x["status"] != "manual_review", rank([x["target"]])))
    queue = sorted(external.items(), key=lambda pair: (pair[0] not in seen, rank(pair[1]), pair[0]))
    name_review.sort(key=lambda p: (p["country"] != "SE", rank([p])))
    return {
        "offline_only": True, "external_requests": 0, "production_writes": 0,
        "rows": len(rows), "countries": stats, "reviewed_eligible_products": len(valid),
        "excluded_products": len(rows) - len(valid), "prior_blocked_without_image": blocked,
        "reuse_target_count": len(local),
        "reuse_unambiguous_url_count": sum(x["status"] == "manual_review" for x in local),
        "external_review_unique_gtins": len(queue),
        "manual_identity_review_count": len(name_review),
        "manual_identity_review": name_review[:limit],
        "reuse_review": local[:limit],
        "external_review": [{"barcode": code, "products": products, "status": "not_checked"}
                            for code, products in queue[:limit]],
        "notes": "Stored image fields are not visual coverage. All candidates need manual "
                 "package, variant, image, rights and current catalogue verification. No new images "
                 "were downloaded. Prior blocked rows and existing image fields are untouched.",
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_file", type=Path)
    parser.add_argument("--limit", type=int, default=20)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    if args.output.resolve() == args.csv_file.resolve():
        parser.error("output must not overwrite the input export")
    with args.csv_file.open(encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        missing = REQUIRED - set(reader.fieldnames or [])
        if missing:
            parser.error("missing CSV columns: " + ", ".join(sorted(missing)))
        result = report(list(reader), args.limit)
    # Exclusive creation prevents accidentally replacing an existing report/export.
    with args.output.open("x", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
    print(json.dumps({k: v for k, v in result.items() if not k.endswith("_review")}, ensure_ascii=False))


if __name__ == "__main__":
    main()
