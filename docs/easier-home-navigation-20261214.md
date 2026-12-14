# Easier home navigation — 2026-12-14

Separate UX draft based on verified stable PR #51 at 8b33cb3309412bf9eff175665ca8b04b581c9749. Do not merge or publish automatically.

- Four one-tap category shortcuts just below the existing search (meat, drinks, dairy, coffee). Remaining four categories available in a disclosure, with the same catalogue URLs. Full category highlight sections and all product cards retained.
- Replace temporary preview and pilot labels with clear navigation.
- Jump to existing weekly offers without a new fetch.
- Distinguish comparison load failure from empty results; retry available without reloading the page.
- Mobile fixture verifies four visible category links, all eight available when expanded, first-screen reachability, and offer shortcut focus. Previous private route and shopping tests retained.

No production changes, price calculations, data, images, new dependencies or new store offer sources. This is a navigation-first pilot, not the final design. Next steps after tests: review screenshots, choose whether to reduce category highlight duplication, verify official store magazine links and actual Base44 test-app isolation.
