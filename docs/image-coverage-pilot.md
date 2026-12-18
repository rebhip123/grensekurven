# Offline image review — recovered 2026-12-18

The older `work/catalog-image-pilot` branch contained an offline CSV selector and
an optional Open Food Facts lookup. This revision restores the read-only work
tool, not the older UI, API requests, price logic or Base44 data writes.
It first looks for already stored, attributed exact-product photos. It never
opens a network connection, supplies a guessed barcode, or overwrites an
existing image or a previously blocked record.

Run with a fresh Products export from the original app, outside Git:

```sh
python scripts/image-coverage-pilot.py /path/to/Products_export.csv --output /path/to/image-review.json
python -m unittest discover -s scripts -p 'test_image_coverage_pilot.py'
```

The report is a bounded manual queue (at most 20 per section); totals describe
the full export. It includes:

- Existing nonempty image fields, by country (not a rendered-image coverage metric).
- Manual reuse candidates with a matching verified-shape GTIN and package, or exact
  normalized name/brand/package, and recorded source, credit, CC BY-SA version
  and review note. The latter is not a barcode verification. Conflicting
  pictures are flagged, not selected. Distinct explicit GTINs/brands are rejected.
- A GTIN research queue and a separate manual identity queue where more evidence
  is needed. Swedish unblocked items and selected border-shopping staples are
  prioritized, not claimed to be ranked by actual popularity.

Prior blocked reviews, demo/sample data, variable/uncertain packs and duplicate
IDs are excluded. All candidate photos still need current data readback,
visual variant/packaging and source/rights checks. No imports or copy operations
are emitted. Existing frontend reference images and category illustrations may
already cover some empty fields; review the rendered app before sourcing more.

## Snapshot check

Local run against Products_export (30).csv, saved 2026-12-15: 1,008 product
records; NO 371 / 262 stored image fields, SE 637 / 144 stored image fields.
906 eligible records, 343 eligible prior blocked records without images, one
local reuse candidate, zero new GTIN lookup candidates, and 177 unblocked
manual identity review candidates. These are snapshot counts, not current
production counts. No export or per-product report is committed. The one reuse
candidate needs readback and visual verification before changing any record.

This is an offline diagnostic rather than a published feature; no Base44 credits,
deployment, prices, image downloads, or scheduled jobs are involved.
