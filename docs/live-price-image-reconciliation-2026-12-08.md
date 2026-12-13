# Live lesekontroll – mottatt 8. desember 2026
Kilde: brukerens Base44-leserapport, ikke uavhengig live-verifisert fra GitHub. Ingen endringer foretatt av ChatGPT. Tellere: 973 Products, 1610 PriceObservations, 209 ProductMatches.

| Gruppe | NO-ID | SE-ID | Eksisterende approved match |
|---|---|---|---|
| Jarlsberg | 6b129f4ebea9e04792c1a940 | 6b03c95443a0f2fbf0762c34 | 6b16f62602662a56a7124e4 |
| Baconterninger | 6b129cb5db099757738796c1 | 6af154576e8a94c2739bbe16 | 6b16f62602662a56a7124e5 |
| Philadelphia Original | 6b17310bfd48f4950a991bcc | 6b17310bfd48f4950a991bd0 | 6b173113295db603d69b0f53 |
| Löfbergs Mellanrost | Oda 6b129cb5db099757738796be (bekreft matchens faktiske NO-ID) | 6b17310bfd48f4950a991bcf | 6b173113295db603d69b0f52 |
| Löfbergs Kharisma | 6b129cb5db099757738796bf | 6b17310bfd48f4950a991bce | 6b173113295db603d69b0f51 |

Alle fem har allerede godkjent par. Ingen nye produkter, priser eller par behøves i denne avgrensede runden. Jarlsberg og bacon har gyldige Nordby-tilbud t.o.m. 13.12; NO nettpriser 04.12. Philadelphia online 36,50 NOK / 20,95 SEK, 07.12. Kaffens SE nettpris 73,95 SEK, eventuell flerkjøp separat. Bevar alle alternative koblinger og historikk.

## Avgrenset neste endring (krever Base44-tilgang)
1. MENY 6ade5f5d0dd372777cb21ee1, GTIN 7310050001043: bekreft at det er filtermalt kaffe 450 g fra faktisk produktkilde; endre bare category til eksisterende kanonisk kaffekategori (kode categoryFor kjenner coffee). Bevar navn/GTIN/kilde/bilde/observasjoner. Ikke slå sammen med Oda-post.
2. Undersøk Oda store_id 6adcd4d57ea641c2daf52b2c og andre Oda-poster: teller for avhengige prisobservasjoner, demo/sample og kilde. Ingen global endring av is_demo eller flytting av observasjoner før konsekvensene er avklart. Ingen automatisk korrigering.
3. Målrettet eksisterende bildepilot, GTIN 4000339697908, 7310050001043, 7310050001982. Behold alle nåværende bilder. Philadelphia: OFF-treff rapportert av Base44, men begge butikkposter mangler verifisert GTIN. Ingen auto-kopiering basert på kandidat-GTIN; bekreft faktisk pakning og bilde, råbildebidragsyter, bilde-ID/revisjon, kilde/attribution og lisensvilkår. OFF-produktssidene var utilgjengelige fra ChatGPT-webverktøy. OFF generell CC BY-SA-lisens: https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/tutorials/license-be-on-the-legal-side/ ; bilde-ID/revisjon: https://openfoodfacts.github.io/openfoodfacts-server/api/how-to-download-images/ . Ikke tolke generell lisens som individuell rettighetsbekreftelse.
4. Hvis og bare hvis identitet og rettigheter er verifisert og bildene mangler, fyll eksisterende felter for image_url, source, source_url, license, credit, checked_at/note. Aldri overskriv et eksisterende bilde, endre GTIN ut fra foto alene eller overføre foto på tvers av ulik pakning. Jarlsberg fast 700g vs veievare ca. 830g, bacon forskjellige merker: egne bilder. Alternativ: egne produktfoto.
5. Returner feltvis før/etter og blokkere; behold tellere 973/1610/209 hvis ingen samtidige eksterne endringer. Ingen import, sync, publisering, kodeendringer, merge, testapp eller andre dataendringer.
