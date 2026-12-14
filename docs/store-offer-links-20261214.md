# Official border offers — 2026-12-14

PR #52 passed isolated mobile smoke on its previous head (49273288755). Add a public /tilbud directory and one prominent compact home link. Retain existing registered product offers, now two initially, with expansion to all; no prices changed.

Ten distinct official URLs checked 2026-12-14, eleven area entries (shared Gränsköp campaign page). Willys omitted because direct page could not be accessed in verification. Töcksfors center uses JavaScript to display offers. No copying advertisements, images, logos or prices, no tracking, no external fetch by the app, no paid placements. New tabs use noopener noreferrer. Area preference is local, non-sensitive, defaults to Nordby. Links may change and need periodic manual verification.

Mobile and full regression tests required. Real external destinations not opened by isolated browser; separate manual source verification performed. No production deployment or data changes.
