# Sikkerhetskontroll før publisering

Status: kildekode og CI er ikke bevis på faktisk tilgangskontroll i Base44. Ikke publiser før funnene nedenfor er avklart. Bruk et isolert testmiljø med samme kode og tilgangsregler, uten produksjonsdata, secrets, e-post eller aktive prisjobber. Ikke kopier persondata.

## API-nøkler
- Base44 rapporterer ingen registrerte secrets. Primat bruker demo-endepunkt, Kassalapp er valgfri. Ikke opprett eller roter nøkler uten behov.
- Kontroller eksakt fil og linje for begge scannerfunn. `integrationStatus` krever admin og returnerer boolske verdier; hemmelighetsnavn er ikke hemmelighetsverdier.
- Kjør ny scan etter synkronisering av riktig commit. Ingen faktiske nøkkelverdier skal fremgå av rapport eller logger.
- Søk etter faktisk hardkodede verdier i frontend, backend og tilgjengelig Git-historikk; rapporter kun fil/commit og type funn, aldri verdien. Separat kontroll av Base44-logger kreves.

## Isolerte tester med A, B, admin og utlogget klient
Alle testposter er nye. Bruk A og B som forskjellige ordinære brukere, aldri ekte kundedata.
| Test | Forventet |
|---|---|
| A oppretter egen liste og vare via app | Tillatt |
| A leser/endrer/sletter egen vare | Tillatt |
| B leser A sin liste eller vare direkte via API | Avvist eller tomt resultat |
| B endrer/sletter A sin liste eller vare direkte via API | Avvist |
| B oppretter egen vare med A sin list_id direkte via API | Avvist (ikke dokumentert håndhevet i gjeldende RLS) |
| B flytter egen vare til A sin list_id ved oppdatering | Avvist (ikke dokumentert håndhevet i gjeldende RLS) |
| Utlogget klient leser/skriver lister og varer | Avvist |
| Utlogget klient leser offentlig katalog og priser | Tillatt |
| Ordinær bruker sender inn drivstoffrapport via submitFuelReport | Tillatt, pending og riktig eier |
| Ordinær bruker oppretter FuelReports direkte | Avvist |
| Ordinær bruker leser/oppdaterer status/modererer rapport | Avvist |
| Admin godkjenner testdrivstoffrapport | Tillatt, korrekt offentlig FuelPrices-rad |
| Ordinær bruker eller utlogget klient kaller integrationStatus eller prisimport | Avvist |
| Admin kaller integrationStatus | Kun boolske statusfelt |
| Planlagt synk og feilvarsling | Test med isolerte mock-kilder og uten e-post til virkelige mottakere |

## Handleliste: funn og reparasjonsalternativ
ShoppingListItems har radbasert eierskap, men regelen validerer ikke foreldreliste. Ikke anta at RLS støtter kryss-entitet-oppslag uten offisiell dokumentasjon og runtime-test. Gjennomgå alle create/update/delete-kall (inkl. listSave.js og ShoppingList.jsx) og andre indirekte kall. Dersom relasjonell RLS ikke støttes, bruk en autentisert backend for skriving som verifiserer både vareeier og listeeier, nekter endring av list_id/product_id/eier via vilkårlig patch, og begrenser direkte skriving i entiteten. Behold eksisterende dataformat, privat pris og kømekanismer. Migrer frontend og test alle lagringsflyter samtidig. Ikke endre eksisterende rader som del av denne kontrollen.

## Avhengigheter
- Hent audit med advisory-ID, range, fixAvailable og dependency paths. Skille direkte advisories fra avledede metavulnerabilities.
- Ikke bruk audit fix --force eller nedgrader SDK automatisk. Prøv offisiell kompatibel oppdatering, deretter eventuelt dokumentert sikker override på separat gren.
- Kjør npm ci, full testsuite, build og npm audit. Ikke tolk en rapportjobb med grønn status som null sårbarheter.
- Dokumenter faktiske resterende funn og plattformens vurdering før publisering.
