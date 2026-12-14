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
