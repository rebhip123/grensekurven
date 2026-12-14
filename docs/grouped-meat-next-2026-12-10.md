# Varegrupper – neste trinn (2026-12-10)
Read-only development. No Base44 writes, imports, publishing or price refresh.
The previous mince pilot retains its 18 reviewed identities and UI. The shared kilogram engine is extracted so future groups can use the same guards and lowest eligible Norwegian reference. Equal-time price observations with conflicting bases or unit labels now fail closed.

## Next reviewed identity queue (not an active register)
| Group | Product candidate | Existing product ID | Evidence / hold |
|---|---|---|---|
| Baconterninger | Nordfjord 250 g NO | 6b129cb5db099757738796c1 | Oda candidate 86% pork; verify exact current catalogue snapshot and price |
| Baconterninger | Majesty 500 g SE | 6b03c9531e0c3518a474a8c4 | Confirm exact identity, composition and local offers; GTIN evidence 5707196060515 in prior image review |
| Baconterninger | Majesty 500 g SE | 6af154576e8a94c2739bbe16 | Possible duplicate identity; verify before grouping, retain both records |
| Kyllingfilet | Ytterøy naturell 1.4 kg NO | 6b1301ebb0d71fdc6627c88f | Plain chicken fillet, verified prior source; check exact catalogue snapshot |
| Kyllingfilet | Kronfågel mörad 2 kg SE | 6add04183bc06e0c9aca4f16 | GTIN 7300322624001, frozen 87% chicken with brine; show composition, not pure meat equivalent |
| Kyllingfilet | Guldfågeln frozen whole breast 2 kg SE | 6b0d03b49da4133af3668186 | Prior local offer candidate, verify composition and current snapshot |

Sources: docs/meat-quality-audit-2026-12-10.md, docs/price-quality-review-2026-12-08.md, docs/price-coverage-check-2026-12-10-evening.md, docs/image-updates-confirmed-2026-12-09.md. These are historical review records, not independent live checks.
Complete latest Products and PriceObservations exports were not available in this session. No new group memberships activated. Check exact ID, name, brand, package quantity/unit, barcode, variant description, demo/sample and package flags. Verify current observations and store identity. Never infer that historical offers remain valid.

## Display rules
One neutral illustration per group, no duplicated NO/SE pictures; retain individual photos and attribution. Distinct groups for diced versus sliced bacon, pork versus poultry bacon, whole raw breast versus strips/cooked products. For whole raw fillet, visibly distinguish fresh/frozen and meat content/brine; compare per kg of packaged product only. Do not represent 87% chicken as 100% or calculate equivalent pure meat without a separate documented method. If composition unknown, mark it; do not present as exact. Use only eligible recorded prices; show local store versus chain reference, not a claim of whole-market cheapest. No percent without both countries and valid FX.
Next: review candidate snapshots, then add group-specific registry and a compact common UI; mobile preview at 360/390px and CI before merge.
