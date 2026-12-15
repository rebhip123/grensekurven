# Prisfornyelse – isolert prøve, 15. desember 2026

Ingen ny kilde er autorisert i denne kladden. Ingen HTTP, databaseoppdatering, workflow-endring eller publisering. Prisovervåkingen og eksisterende dagsjobb beholdes.

`src/lib/priceRenewalPreview.js` er en ren forhåndskontroll for eksisterende svenske nettvarer med fast enkeltpakning, kjent strekkode, samme eksisterende kilde/butikk/produktlenke og ordinær pris. Alle vilkår må være eksplisitt dokumentert; pant, flerkjøp, veievarer og ukjente vilkår avvises. Kontrollen tillater kun et review_candidate-resultat og har ingen skriverute. Testene benytter syntetiske data. Terskelen for avvik er 50 % ned eller opp; dette er en foreløpig konservativ pilotregel, ikke en prisgaranti.

Før en virkelig adapter: dokumenter lovlig innhenting og viderebruk, stabilt endepunkt, eksakt kildeomfang og butikk-ID, autentisk kontrolltid, faktisk produktidentitet og komplett prisgrunnlag. Godkjent scope skal komme fra betrodd, gjennomgått konfigurasjon, aldri fra en nettrespons eller brukers påstand. Bevisreferansen må kontrolleres mot faktisk kildedata; validatoren verifiserer ikke juridiske rettigheter eller autentisitet på egen hånd. Produkter/Stores-enum inkluderer ikke ICA/Willys som nye kilder; ingen schemaendring utføres nå. Nye kilder eller manglende GTIN krever egen vurdering.

Neste: gjennomgå eksisterende Base44-kjøringer i Test Data, og avklar om minst én kilde kan godkjennes. Deretter test reell lesing i et separat, avgrenset adapterforsøk. Før enhver skrivetilgang kreves ny kontroll av gjeldende prispost, konflikt/idempotens, historikk, kildevilkår, kostnader, sikkerhetskopi og eksplisitt produksjonsgodkjenning. Ikke endre confirmed_at på grunnlag av et hentet tidsstempel alene.

Dette er klargjøring av kvalitetssperrer, ikke automatisk prisfornyelse. Ingen av de 50 prioriterte varene anses oppdatert av denne koden.
