# Priser uten et nytt prisdataabonnement

Grensekurven viser svenske matvarer selv om en godkjent norsk sammenligning mangler. Norske MENY-priser er nettpriser og dekker et avgrenset utvalg. Brukeren kan i tillegg registrere sin egen norske pris for samme pakke i en privat handleliste. Ingen betalt API-konto eller prøveperiode opprettes av denne endringen.

## Kilder og begrensninger

| Kilde                                                               | Tilgang                                   | Hva som faktisk vises                                                                                                        |
| ------------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| [Nordby Supermarket](https://www.nordbysupermarket.se/ukens-tilbud) | Offentlig tilbudsside                     | Daterte kampanjer ved Nordby; ikke hele sortimentet                                                                          |
| [MaxiMat Nordby](https://www.maximatnordby.se/ukens-tilbud)         | Offentlig tilbudsside                     | Daterte kampanjer ved Nordby                                                                                                 |
| [MaxiMat Svinesund](https://www.maximatsvinesund.se/ukens-tilbud)   | Offentlig tilbudsside                     | Daterte kampanjer ved Svinesund                                                                                              |
| [Primat](https://primat.nu/api)                                     | Eksisterende nøkkelfritt v3-demoendepunkt | Begrenset utvalg. Butikk-ID identifiserer ikke et bekreftet butikksted i appen. Endepunktet er udokumentert og kan forsvinne |
| MENY                                                                | Eksisterende sitemap og JSON-LD           | Norske nettpriser, uten Kassalapp-nøkkel                                                                                     |
| Norges Bank                                                         | Eksisterende valutakurs-API               | NOK per 100 SEK; kursdato vises                                                                                              |

Teknisk tilgang til tilbudssidene er testet. Dette dokumenterer ikke en lisens til kommersiell eller systematisk viderebruk. Avklar gjenbruksvilkårene med kildene før kommersiell lansering. Produktbilder fra de nye tilbudskildene kopieres ikke. Primat-attribusjon med lenke beholdes. Base44s egne drifts- og ressursgrenser gjelder fortsatt.

## Prisregler

- Tilbud lagres med butikk, kilde, kontroll- og hentetid, sluttdato og kjøpsvilkår. Dato uten klokkeslett inkluderer hele dagen i Europe/Stockholm. Ukjent prisformat eller tilbudsperiode gir en synlig kildefeil; ingen pris fylles inn ved gjetting.
- Utgåtte eller fremtidige tilbud brukes ikke som gjeldende pris. Ferskhet bygger på `confirmed_at`, aldri hentetid eller `changed_at` alene.
- Primats `multiprice` er pris **per vare**. Butikkenes «N for X» lagres som samlet pakkepris med `price_basis: bundle`. Begge vises med riktig samlet kjøpskrav.
- Flerkjøp anvendes bare på komplette grupper. Rester krever en dokumentert enkeltpris i samme butikk. App-/medlemspris brukes ikke automatisk. Maksantall og pant merkes.
- Kr/hg omregnes til kr/kg med originalgrunnlaget som merknad. Veievarer kan få desimalmengde; faste pakker rundes opp til hele pakker.
- Tilbudsgrupper og størrelsesintervaller gjøres ikke om til en bestemt SKU. Nye butikktilbud oppretter ikke automatisk godkjente produktkoblinger.
- Bare godkjente koblinger gir en offentlig besparelse. Manglende kurs, pris eller kompatibel størrelse gir ingen besparelse. Ved ulike størrelser oppgis prisforskjellen for samme mengde som den norske pakken; handlelisten bruker faktisk antall pakker.
- Svensk handlebudsjett og besparelse har hver sin dekningsteller. En manglende pris blir aldri null kroner. Private norske referansepriser lagres bare i ShoppingListItems med eksisterende eierbaserte tilgangsregler.

## Drift i Base44

Endringen følger repoets eksisterende git-synk. Publiser fra Base44-dashboardet etter synk; ikke bruk CLI-deploy som omgår git-synken.

1. Kjør «Hent svenske butikktilbud» i Admin. Kontroller kildeoppsummering og SyncLogs.
2. Kjør «Hent MENY-priser». Ingen Kassalapp-nøkkel trengs.
3. Kontroller Matvarer, kategorier, butikkfilter og en privat handleliste. Godkjenn bare par der merke, variant og størrelse er kontrollert.
4. Den eksisterende dagsjobben er utvidet til å kalle svenske butikktilbud og MENY. Bekreft at jobben faktisk er aktiv og kjører med administratortilgang i Base44. Ingen ny tidsplan er opprettet under utviklingen.

Drivstoffinnrapportering og moderering beholdes. Feil retning på prisforskjell i literkalkulatoren er rettet. Endringen legger ikke til en automatisk kilde til lokale svenske pumpepriser.

## Verifikasjon 25. oktober 2026

- HTTP-test og parser mot de tre faktiske tilbudssidene: 13 + 13 + 12 gjenkjennelige tilbud. Ett ytterligere kort med ukjent prisformat ble hoppet over og loggført. Tilbudsfristene var 25. oktober; disse skal ikke fortsette som aktive neste dag.
- Norges Bank svarte med 94,03 NOK per 100 SEK, kursdato 23. oktober.
- `npm test` (Node 24): 22 tester, inkludert gjentatt import, sideinndelte SDK-oppslag, alle butikker per GTIN, fjernede pristyper, tilbudsfrister ved svensk midnatt, vilkår, mengdeberegning, privat referansepris, drivstoffretning og serverrendring av det faktiske produktkortet.
- `npm run build` og `npm run lint`: passerer. Bygg i dette arbeidsmiljøet mangler Base44-app-ID; et vellykket Vite-bygg beviser ikke at skyfunksjonene er publisert.
- `npm run typecheck`: 104 eksisterende typefeil, samme feilmeldinger før og etter endringen; ingen nye feil. Hovedsakelig gamle typer i innlogging/UI og drivstoffadministrasjon.
- Produksjonsdatabasen er ikke endret. Base44-innlogging/app-ID mangler i arbeidsmiljøet. Lokal nettleservisning ble blokkert; ingen visuell godkjenning eller end-to-end-test av den publiserte appen hevdes.
