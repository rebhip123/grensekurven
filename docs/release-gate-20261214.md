# Release gate: Grensekurven — 2026-12-14

Scope: draft PR #50 based on draft PR #45. Do not merge or deploy without explicit approval. The previous tested head 95ca6799a0f93337e72064c4d84f43804a7a6273 passed 704 Node tests, 63 Vitest tests and the production build (run 49255356285). These results apply to that exact commit only.

## Required checks before release
- [ ] Exact candidate commit: complete automated tests and production build green.
- [ ] Isolated browser smoke: 320, 375 and 390 CSS px, no horizontal overflow or uncaught exceptions; home, search, product alternatives, add, change quantity, reload and remove. Test fixture only, not live Base44, no external network calls allowed.
- [ ] Review screenshots from exact candidate, especially price text and 44px touch targets. Verify real photo loading separately; isolated test blocks external image URLs.
- [ ] Verify public browsing as a guest and authenticated shopping flows on real test app. Confirm test app and production have different app IDs; never copy private customer data into test app.
- [ ] Obtain timestamped read-only production exports of Products, ProductMatches, PriceObservations, Stores, ExchangeRates, and any additional price-critical tables. Export schemas/configuration and verify image assets separately. Keep sensitive user and shopping-list backups private and access restricted; never commit them to GitHub.
- [ ] Record counts, primary-key sets, foreign-key integrity and checksums; compare baseline with candidate; no unintended deletes, writes, or price changes. Export files alone are not proof that restore works.
- [ ] Validate a non-production restore plan using sanitized data and document rollback of application code plus separate data restoration. No production restore test.
- [ ] Check current price sources, currency, expired offers, pack quantities, deposits and memberships. Verify the ordinary banana vs plantain match flagged in the prior audit before release.
- [ ] Review actual PR diff and branch dependency/order. No direct merge of the stacked image PR into production. Obtain explicit user approval for each production merge/deployment.

No production database connection or backup has been verified by this change. The fixture SDK is copied into the disposable CI checkout only. Previous mobile smoke PR #46 remains untouched.

## Follow-up review: 14 December 2026
- Candidate a31206806bee375766413d4ee6ef38318b7c1e69 passed 767 automated tests and the production build (49255909463), and isolated browser smoke at 320/375/390 px (49255909424). New changes require fresh results.
- Read-only exports contain 62 expired rows still marked current (55 products). Shared price policy checks campaign dates independently of the active flag. New synthetic regression fixtures reproduce the export's nine date/type/source groups; no production data is committed.
- The reviewed banana/plantain edge has match_method=demo despite approved status. The draft now excludes demo edges from shared counterpart ranking and indexing, consistent with front page rules. No database row changed.
- CI is isolated; real Base44 test versus production app IDs and restore remain unverified.
