# Samlet testversjon – 14. desember 2026

Kun review; ikke publiser eller merge uten ny godkjenning.
- Original main: c06008073a0117aafc9679bbc508b629e8fe8c25.
- Uendret backup: backup/review-work-20261214, 0c0d8655ea51c2159b1080b319f96cefc5d6995b.
- Samler frontend, grupper, tilbudskort, søk, handleliste, bilder og tilhørende testarbeid fra backup. De fire filene fra isolert PR #70 var identiske i backup.
- Original DailyPriceSync, syncAllPrices, exchange.ts, fetchExchangeRate og syncAlert-test er gjeninnført byte-for-byte.
- Rate-only- og valutaforsøk samt automatiske eksterne dekningsprober er utsatt i denne grenen, bevart i backup.
- Nye shoppinglist-felter og feedback-entity/funksjon inngår i kladden: må kontrolleres i isolert Test Data, inkludert tilgang, eksisterende handlelister og migrering. Ingen schemaendringer i produksjon nå.
- Alle produkttall og kandidater i arbeidsbackup/hovedliste er separat dataarbeid; ingen CSV-import eller dataendring i denne PR.
- Før release: full CI og mobiltest, kontroll av lisens og kildevilkår, faktisk Base44 Test Data, bekreftet original synk og kostnader, godkjent tilbakeføring, eksplisitt produksjonsgodkjenning.
- Ikke slett gamle grener eller kladder. Denne PR er en kandidat, ikke en ferdig release.
