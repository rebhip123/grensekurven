# Free price source strategy — 2026-12-09

Owner constraint: no paid price data, no contact/email to stores, no new agreements. Preserve existing catalogue and history. Read-only assessment; no automation enabled.

## Source decisions
- Existing border-store advertisements: first priority, limited review of current dated offers. A publicly readable site is not a blanket commercial reuse licence. Check site terms/robots, provenance, exact store, package, conditions and expiry; stop on denial or unclear rights. Never renew historical campaign observations from an old snapshot.
- MENY/Oda/Mathem: individual public product page candidates, no new bulk crawler or scheduled commercial republication until usage rights are established. Mathem robots policy https://www.mathem.se/robots.txt requires meaningful bot identifier (program and company name OR contact email), backoff and Retry-After. This is not a data reuse licence.
- Mathem MCP excluded: https://www.mathem.se/se-en/legal/mcp-developer-terms/ (updated Nov 24 2026), section 7 limits catalog/price storage and redistribution beyond current end-user request and prohibits competing apps directing customers to other grocery retailers. Do not use it as a feed.
- Open Prices: https://prices.openfoodfacts.org/api/docs and https://openfoodfacts.github.io/open-prices/guides/data/ — ODbL, provenance and share-alike obligations; evaluate an isolated dataset and licence-compliant attribution before any import. Country listing https://prices.openfoodfacts.org/countries?filter=location_count_gte_1 showed 25,274 NO and 5,946 SE observations (not unique or fresh products); actual overlap unknown. Public product lookups for 8413178404921, 7310130013669, 8005110004704 not retrievable by current search tool; do not interpret as zero records. Pilot exact GTINs, original observation dates, currency, country, location, receipt/price-tag evidence and discount conditions. Never treat receipt date as today's shelf price. Keep source and licence metadata separate.
- Open Food Facts product images: check per-image rights/attribution and exact product. No unsupported product image copying.
- Delitea: public Mutti Bolognese 400g listing showed 32 SEK / 80 SEK/kg, but snapshot two weeks old, robots retrieval unsuccessful. Not a verified current import, automation not approved.
- Mathem Grandiosa 155g page marked discontinued; AXA 825g page displayed campaign ending Nov 28. Exclude stale prices.
- Primat and Kassalapp: not part of strategy.

## Fallback
Own collected receipt or shelf-price observations, with exact barcode and store/date, no need for store contact. Strip personal/payment details; do not expose receipt images without consent. Optional later customer contributions only after moderation and privacy safeguards. No fabricated price, no silent refresh. Show missing/aged prices honestly; allow useful single-country offers without claimed savings.

## Next gate
Read-only coverage pilot against 27 unique Swedish products missing a newer price (30 pairs in post-safety export-based queue). Count exact identity + usable observation age, local vs online, distinct stores. Do not write to Base44, activate sync or merge/publish. Prioritize coverage of existing valuable pairs rather than catalog growth.
