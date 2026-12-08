# Grensekurven – innholdsarbeid 8. desember 2026
READ-ONLY kontrollpakke, aldri en importfil. Historisk grunnlag: Grensekurven_kontroll_94_2026-12-07.csv (94 utvalgte problempar; ikke full katalog). Nyeste verifiserte kode før dokumentendring: 3316d9bba38cd1d531990036f8d100dcb4822586, 528/528 Node-tester, Vitest og bygg bestått.
 
## Resultat fra eksport
- 51 godkjente: 38 missing, 9 guided, 4 incompatible.
- 43 pending: 41 missing, 1 guided, 1 incompatible.
- De 38 godkjente missing-parene peker på 31 unike SE-produkt-ID-er og 35 unike NO-ID-er. Dette er ikke nødvendigvis 31 manglende svenske priser: begge sider må kontrolleres.
- Vedlagt queue sorterer eksisterende svenske produkt-ID-er etter antall godkjente problempar, ikke forventet besparelse. Uklar variant har prioritet for avklaring, ikke godkjenning.
 
## Første prisrunde – lesekontroll av offentlige sider 8. desember
Alle beløp er kandidater, ikke innskrevet i databasen. Norske nettpriser er referanser, svenske lokale kampanjer gjelder angitt butikk. Ingen automatisk oppdatering av confirmed_at: nettutdrag kan være cachet. Kontroller nyeste kilde, datoregel, salgsbetingelser og produkt-ID ved faktisk skriving. Ikke erstatt eller slett gamle observasjoner, ikke importer denne filen.
 
| Prioritet | Vare | Eksisterende produkt-ID fra eksport | Pris | Kilde og vilkår | Beslutning |
|---|---|---|---|---|---|
| A | Nordfjord ternet bacon 250 g | 6b129cb5db099757738796c1 | 48,90 NOK/pk | https://oda.com/no/products/69071-nordfjord-ternet-bacon/ | Match eksakt kildeprodukt; 195,60 NOK/kg |
| A | Majesty baconterninger 500 g | 6b03c9531e0c3518a474a8c4 | 39,95 SEK/pk | https://www.maximatnordby.se/ukens-tilbud?page=1 til 13.12 | Sjekk at eksisterende produkt kan knyttes til ny butikk uten å endre kildeidentitet; ellers egen korrekt observasjon/produkt etter kontroll |
| A | Majesty baconterninger 500 g | samme kandidat-ID | 39,95 SEK/pk | https://www.maximatsvinesund.se/ukens-tilbud?page=1 siden oppgir til 20.12 | Dato/start påfallende: verifiser kampanjeperiode før registrering; hold separat fra Nordby |
| A | TINE Jarlsberg 700 g | 6b129f4ebea9e04792c1a940 | 133,50 NOK/pk | https://oda.com/no/products/435-tine-jarlsberg/ | 190,71 NOK/kg |
| A | Tine Jarlsberg hel bit ca. 830 g | 6b0d03b77e79729d475b2eff | 89,95 SEK/kg | https://www.maximatnordby.se/ukens-tilbud?page=1 til 13.12 | VEIEVARE, ikke 89,95 per 830 g eller 1 kg fast pakning. Kontroller produktets identitet, tidligere Svinesund-kilde og vekt; samme type ost, ulike pakninger |
| A | Pepsi Max 4 × 1,5 l | 6b1301cd2a5d16d0b3f89c34 | 94,90 NOK/pk + 12 NOK pant | https://oda.com/no/products/12592-pepsi-pepsi-max-4-x-15l/ | 15,82 NOK/l eks. pant |
| B | Pepsi Max 24 × 330 ml, PET | 6b03c9531e0c3518a474a8c7 (kandidat) | 199,95 SEK for 2 brett | https://www.maximatnordby.se/ukens-tilbud?page=1 til 13.12 | Flerkjøp, 48 flasker / 15,84 l totalt; min_packages=2, bundle; pant ikke dokumentert i utdraget. Ikke erstatt gammel 8 × 1,5 l-post. Pending-par må kontrolleres, Lemon og Lime ikke godkjennes som original. |
| B | Guldfågeln frossen kyllingbrystfilet 2 kg | 6b0d03b49da4133af3668186 | 169,95 SEK/pk | https://www.maximatnordby.se/ukens-tilbud?page=1 til 13.12 | 84,975 SEK/kg; eksisterende NO-par må vurderes på nytt. |
| B | Kyllinggården 600 g | 6ae3416c92f7b4d0f7cffa55 | 119 NOK (kun sidetittel) | https://meny.no/varer/kylling-og-fjaerkre/kylling/kyllingfilet/kyllingfilet-7035620069598 | BLOKKER: tittelen viser strimlet, svensk er hel fryst brystfilet. Ikke ny godkjenning eller markedsføring som samme vare; undersøk korrekt hel filet. |
| B | Löfbergs filtermalt 450 g flere smaker | 6b0d03b5ffa5c9afdef1e6c0 (kandidat) | 49,95 SEK/pk | https://www.nordbysupermarket.se/ukens-tilbud til 13.12, maks 6 | Ikke dokumentert konkret Mellanrost/Kharisma. Ikke automatisk godkjenne par. |
 
## Rekkefølge for neste pris- og bildeinnsats
1. Først ternet bacon og Jarlsberg; oppdater eksisterende sikre identiteter først når live lesekontroll og kildevilkår er avklart.
2. Pepsi 12 l er ikke samme pakning som 7,92 l; 6 godkjente par knyttet til 12 l-posten trenger en ny pris på akkurat 12 l. To-brett-kampanjen er egen kandidat.
3. Fersk hel vs frossen hel kylling må merkes; strimlet vs hel kontrolleres separat.
4. Kaffe, ost og bacon: spesifikk merkevariant og pakkestørrelse før pris; ulike merker har egne bilder. For kaffe, ikke gjenbruk bilde av feil brenningsgrad.
5. Bildekontroll: les aktuelle Products-felt, gjenbruk eksisterende produktbilde ved samme GTIN og samme pakning/variant, med kilde/lisens/attribusjon; aldri overskriv fungerende bilde, aldri bruk ulik pakningsstørrelse som identisk foto. Butikkenes kampanjebilder er identitetsreferanser, ikke automatisk lisens til gjenbruk.
6. Ikke bruk Primat/Kassalapp til ny betalt prisinnhenting. Ingen e-post. Monster-blokker og særregler for morsmelkerstatning må vurderes før markedsføring.
 
## Sperrer før Base44-oppdatering
Fersk Products/PriceObservations/ProductMatches-lesekontroll, deduplisering med ID/GTIN/kilde-ID og butikk, riktig price_basis og min/max, faktisk kampanjeperiode, prisens valuta, kildevilkår for bruk og bilde. Behold historikk og status på alle eksisterende par inntil eksplisitt kontroll. Ingen data skrevet i denne runden.
