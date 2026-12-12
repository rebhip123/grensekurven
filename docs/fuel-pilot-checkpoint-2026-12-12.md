# Fuel pilot – source and review checkpoint (2026-12-12)

Scope: review branch only. No Base44 deployment, live data writes, workflow activation, paid API, or changes to grocery products or matches.

## Source verification

- SSB table 09654, https://www.ssb.no/statbank/table/09654/ : public table displayed October 2026 prices of NOK 25.67/l (unleaded 95 octane petrol) and NOK 27.26/l (dutiable diesel). These are reference values for a live API smoke test, not app seed data or today's pump prices. The exact PxWeb v2 JSON response could not be retrieved in this session. Verify the actual API dimensions, codes, units and latest period before using the adapter in production.
- European Commission, https://energy.ec.europa.eu/data-and-analysis/weekly-oil-bulletin_en : page lists the tax-inclusive XLSX published 10 December 2026. Download failed, so neither the Swedish observation week nor its values have been verified against the spreadsheet. Do not import inferred values or treat the publication date as the price date. Use the bulletin's documented historical conversion if EUR/1000 l is published; preserve the original source and calculation.
- Optional D1 CSV adapter remains manual and unverified against a real file. No scheduled third-party downloads.
- Existing Norges Bank exchange-rate guard remains unchanged.

## Advisory review queue

The pure function in base44/shared/fuelReviewQueue.ts groups valid approved/pending user observations by country, fuel and normalized exact station text. It considers a six-hour window, requires the newest observation to be within two hours, checks for exact price agreement, and counts distinct account IDs, not submissions. Any conflicting price or unidentified reporter prevents a positive suggestion. It returns no reporter IDs and cannot publish; publication_allowed is always false.

Two accounts are not proof of independent people or an accurate observation. Exact normalized free text is not a canonical station ID. Keep manual approval until station identity, full pagination, data provenance, account abuse, concurrent submissions, and admin/service permissions have been verified. Integrate only in a private admin surface; never expose raw reports or photos publicly.

## Verification gates before release

1. Run the actual Node test suite, build and lint on the review commit; isolated test execution is not full CI.
2. Fetch live SSB JSON and compare latest values and dates with the public table. Download and inspect the official EU workbook with taxes, including Sweden row, exchange-rate basis and units.
3. Verify existing approval path and record counts in a test environment. Check that direct client creates fail and service-mediated pending creation succeeds.
4. Test an anonymous visitor, signed-in reporter, repeated submission, conflicting report, administrator approval, and public observation display at 390px and narrow mobile widths.
5. Confirm Base44 invocation/storage limits and GitHub quota before enabling any recurring sync. Never activate auto-publication in this pilot.
6. Review branch diff and obtain approval before merging or publishing.

No actual prices have been imported. No public app or production data has changed.
