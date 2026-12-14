# Easier home navigation — 2026-12-14

Separate UX draft based on verified stable PR #51 at 8b33cb3309412bf9eff175665ca8b04b581c9749. Do not merge or publish automatically.

- Four one-tap category shortcuts just below the existing search (meat, drinks, dairy, coffee). Remaining four categories available in a disclosure, with the same catalogue URLs. Full category highlight sections and all product cards retained.
- Replace temporary preview and pilot labels with clear navigation.
- Jump to existing weekly offers without a new fetch.
- Distinguish comparison load failure from empty results; retry available without reloading the page.
- Mobile fixture verifies four visible category links, all eight available when expanded, first-screen reachability, and offer shortcut focus. Previous private route and shopping tests retained.

No production changes, price calculations, data, images, new dependencies or new store offer sources. This is a navigation-first pilot, not the final design. Next steps after tests: review screenshots, choose whether to reduce category highlight duplication, verify official store magazine links and actual Base44 test-app isolation.

## Shorter first screen — 2026-12-14
Previous offer directory head f301647e75da348910c362f989fbccef9bfdd760 passed 772 automated tests, production build and three mobile widths plus guest smoke (49275951423, 49275951413). Default home now shows two lead comparison cards, with the full existing category highlights in a native closed disclosure and all six category links retained. Existing top eight category shortcuts, offer directory, registered offers, comparison rankings, product data and shopping functions unchanged. Browser checks open/close and no overflow. Re-run all tests; no production deployment.

## Search ergonomics — 2026-12-14
Previous compact home candidate a8c528d965e06a23b5216d915f2fccbbf26413a1 passed both CI workflows (49276957370, 49276957408). Add a 44px clear-search button, actual category headings, and visible reset of category/store filters while retaining country and current typed query. Existing pagination, comparison logic, query scheduling, catalogue data, grouped drink packs and saved shopping flows unchanged. Browser checks clear search and retained query/country after filter reset. No production changes. Guest shopping without login remains a separate future pilot (local storage only, explicit merge after sign-in, no private price leakage).

## Norwegian/Swedish search terms — 2026-12-14
Previous search reset candidate 98f0fa8ecbcf1b104a14ed094814d76c007f527a passed catalogue, full regression and isolated mobile workflows (49277491949, 49277492060, 49277491979). Add six narrowly scoped Norwegian-to-Swedish discovery synonyms to existing server catalogue policy: diced bacon, whipping cream, cooking cream, meatballs, wheat flour, mashed potatoes. Existing chicken, mince and diaper aliases preserved. Tests exercise actual readCatalog with synthetic Swedish names, unrelated alternatives, exact quantities, country/category filters and no approved matches or prices. No product, price, ranking or match writes. Changes require actual server deployment to take effect; isolated tests do not prove Base44 deployment.

## Group discovery — 2026-12-14
Prior synonym candidate f5cb6b9475eb81493c3930c0dc89a9fd2822106d passed all three CI workflows (49278310980, 49278310966, 49278311079). Link the ordinary catalogue to existing curated group view with the typed query. Keep single product catalogue and group membership intact. Do not silently transfer country/store filters to a different comparison mode. Clarify group tab label, extend diced bacon discovery alias, test encoded URL and mobile navigation. Existing group results remain based on reviewed identities and price guards; not all search terms have a curated group. No production writes.

## Shopping check-off — 2026-12-14
Previous group navigation head 39caa39ad7ba19c83118bbe864958f3f4750affa: full regression and catalogue passed; isolated mobile timed out opening groups because fixture omitted reviewed IDs (49279205766). Keep strict loader and add inert is_sample placeholders for exact known reviewed-ID reads in disposable fixture; assert missing-price state, not a fabricated saving. Add optional checked boolean on private ShoppingListItems (existing RLS unchanged). Old rows default visually unchecked; no bulk migration. Checkbox uses existing serialized row writes; checked rows sorted after unchecked within normal/store groups, checked count, prices and quantities stay in whole-list totals. Changing purchase quantity or adding more resets completion; own price edits do not. Mobile tests persistence, undo, quantity reset. New schema and actual Base44 writes must be tested in separate test app before deployment. No production data, publication or merge.

## Reusable shopping checklist — 2026-12-14
Prior checklist head 93f929dd4479e8513fe09f2414d9c7f291ead96d passed 775 automated tests, production build and all isolated mobile/guest checks (49280581094, 49280581098, 49280581114). Add progress indicator, remaining count, optional hide-completed in both normal/store views, all-done message and reset check-offs. Reset only patches checked=false on existing checked items through the existing save queue, no deletion, quantity changes or price recalculation. Totals always use full rows. Hide is temporary view state, not stored. Extend mobile tests for hide/show, store mode, reset and reload. No new schema or production changes; actual Base44 schema and write validation still required.

## Connect guest list — 2026-12-14
Local storage foundation 6e044eae1331be69b7299cda11a0121d3c1e3934 passed all three workflows (49284353657, 49284353681, 49284353673). Shopping route now selects local adapter only for a checked guest session and retains authenticated private path. Product detail and quick-add can add locally; guest notices local browser scope. No automatic account import, no database permission changes. New mobile checks local add, checked persistence, quantity, removal and no private reads/writes; admin routes stay protected. Home summary and actual Base44 public settings require follow-up. Browser storage is not backup or synchronization.
