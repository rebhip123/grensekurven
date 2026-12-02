# Read-only image pilot
Run locally with an exported Products CSV (keep exports and output outside Git). Default only selects candidates, no requests:
`python scripts/image-coverage-pilot.py /path/to/Products_export.csv --limit 10 --output /path/to/review.json`

Only after reviewing source terms and attribution requirements, explicitly add `--lookup --contact YOUR_APP_CONTACT_EMAIL`. Limit 20, five seconds between lookups (official limit 15/min/IP). Stop on access/rate-limit or network failure; no retries. No API key, image download, Base44 data mutation or publication. Review actual packaging, variant, name, rights, contributor, license version and attribution before any separate import. A GTIN checksum alone does not prove product identity. Restricted-looking codes are conservatively excluded, not repaired. Food-only API will not cover every baby/non-food item.

References: https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/ and https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/tutorials/license-be-on-the-legal-side/ (2026-12-02). Images CC BY-SA; database ODbL; graphical elements can have other rights. Full terms page could not be accessed during review. Do not enable live lookup or reuse until confirmed.

Originalappens offline arbeidsverktøy. Prioriterer identisk strekkode som allerede finnes i Norge, deretter redaksjonelt valgte grensehandelsvarer, ikke dokumentert popularitet. Ingen deploy, ingen live oppslag i CI. Oppslag krever godkjent kildebruk og kontaktadresse. Kjør `python -m unittest discover -s scripts -p 'test_image_coverage_pilot.py'`.


## Prioritert matpilot
Eksakt norsk/svensk GTIN-overlapp først (uten usikre pakninger/veievarer), deretter vekselvis kjøtt, brus, barnemat, meieri, kaffe, basisvarer og snacks. Ukjente varetyper sist. Kaffefiltre, hygiene, bleier og mulige MME-produkter utelates fra denne matpiloten. Konservativt merke-/variantfilter og motstridende rader holdes for manuell kontroll. Dette er et første grovfilter, ikke fullstendig klassifisering eller rettighetsgodkjenning. HiPP/NAN beholdes i separat kildearbeid. Ingen live oppslag. Utvalget for pilot kan være mindre enn de 340 tidligere teknisk egnede strekkodene.
