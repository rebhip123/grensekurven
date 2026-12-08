# Pris- og bildekontroll, runde 2 – 8. desember 2026
Kun lesekontroll. Supplerer price-quality-review-2026-12-08.md, særlig korrigering av produkt-ID per butikk. Grunnlag: Grensekurven_priskontroll_kaffe_ost_bacon_2026-12-07.json fra tidligere eksport (944 produkter, 1566 observasjoner, 196 varepar, før senere endringer). Ingen live-tilgang. Ikke importer eller endre status automatisk.

## Prioritet 1: To eksisterende Nordby-tilbud – unngå duplikater
Den tidligere kontrollfilen har allerede aktive prisobservasjoner for begge kampanjene, med gyldighet 13.12.2026. Det er altså sannsynligvis koblinger, ikke prisinnhenting, som mangler. Dette er ikke bekreftet live.
- Jarlsberg: NO 6b129f4ebea9e04792c1a940, Oda 435, 700 g, 133,50 NOK. NO observasjon 6b129f4f979cebe4348f0750. SE 6b03c95443a0f2fbf0762c34, MaxiMat Nordby, hel bit ca. 830 g, veievare, 89,95 SEK/kg. SE observasjon 6b163df0ef91df09f7f17007. Eksisterende eldre par med Svinesund 6b129f4f1428dad69942de60 skal bevares. Nordby-ID er IKKE Svinesund-ID 6b0d03b77e79729d475b2eff. Kilde: https://oda.com/no/products/435-tine-jarlsberg/ og https://www.maximatnordby.se/ukens-tilbud?page=1. Begge åpnet 08.12; prisene samsvarer med historisk eksport. Kontroller normal Jarlsberg-variant, veievare og eventuell eksisterende kobling/avvisning. Ikke tolk 89,95 som pakkepris.
- Baconterninger: NO 6b129cb5db099757738796c1, Oda 69071, Nordfjord 250 g, 48,90 NOK. NO observasjon 6b129cb6ce2d4c04fe531fc1. SE 6af154576e8a94c2739bbe16, Majesty 500 g, MaxiMat Nordby, 39,95 SEK/pakke. SE observasjon 6b163df0ef91df09f7f17006. Behold eksisterende par 6b129cb6741a7f9f455bb70e med Nordby Supermarket. Ikke bruk dets SE-ID 6b03c9531e0c3518a474a8c4 til MaxiMat-tilbudet. Kilder: https://oda.com/no/products/69071-nordfjord-ternet-bacon/ og https://www.maximatnordby.se/ukens-tilbud?page=1, åpnet 08.12. Norsk vare dokumentert svin (86 %); svensk sammensetning ukjent. Samme varetype-kandidat, ikke identisk. Kontroller svensk rå/røkt/svin før ny godkjenning.
- Begge SE-observasjonene tilhører i eksporten store_id 6addf2a5cf1b3727c9f5e6ff. Sjekk live store og faktisk pris/gyldighet. Opprett ikke observasjon på nytt hvis aktiv korrekt post finnes. Ingen endring i historikk eller bekreftelsesdato kun basert på dokumentet.

## Prioritet 2: Kaffe – konkrete varianter framfor uidentifisert butikkgruppe
| Variant | NO | SE nettbutikk | Flerkjøp SE | GTIN-kandidat |
|---|---|---|---|---|
| Löfbergs Mellanrost Original filtermalt 450 g | Oda 68499, 95,12 NOK | Mathem 62265, 73,95 SEK | 2 for 139 SEK til 31.12, lagerforbehold | 7310050001043 |
| Löfbergs Kharisma filtermalt mørkbrent 450 g | Oda 68503, 99,20 NOK | Mathem 9057, 73,95 SEK | 2 for 139 SEK til 31.12, lagerforbehold | 7310050001982 |

NO produkt-ID henholdsvis 6b129cb5db099757738796be og 6b129cb5db099757738796bf. NO kampanjer maks 10 til 19.12 eller utsolgt, opprinnelige priser 118,90 og 124,00 NOK. Alle fire nettsider åpnet 08.12. Svenske priser gjelder nettbutikk, ikke fysisk grensebutikk. GTIN-kandidat fra separat produktkilde, ikke bekreftet av de aktuelle Oda/Mathem-sidene. Behold ordinær og betinget pris separat. Ikke anta at forskjellige smaker kan blandes uten bekreftet vilkår. Ikke godkjenn de gamle pending-parene med butikkens uspesifiserte kaffegruppe.
- https://oda.com/no/products/68499-lofbergs-mellanrost-filtermalt/
- https://oda.com/no/products/68503-lofbergs-kharisma-filtermalt-morkbrent/
- https://www.mathem.se/se/products/62265-lofbergs-bryggkaffe-mellanrost/
- https://www.mathem.se/se/products/9057-lofbergs-bryggkaffe-kharisma/
- https://www.coop.se/handla/varor/dryck/kaffe/bryggkaffe/bryggkaffe-mellanrost-7310050001043/
- https://www.dabas.com/productsheet/07310050001982

## Prioritet 3: Philadelphia Original 200 g
Oda 4786: 36,50 NOK. Mathem 5438: 20,95 SEK. Begge åpnet 08.12, 21 % fett, 200 g. Ingredienslistene oppgir ulike stabilisatorer (johannesbrødkjernemel vs guarkjernemel), derfor ikke påstå identisk formulering. MENY 39,50 NOK, GTIN 4000339697908; samme GTIN i Coop-URL, men Coop åpnet nå uten lesbar pris, tidligere 20,50 SEK er ikke fersk pris. Oda/Mathem-GTIN ikke vist. Kontroller eksisterende ID-er via source_product_id og GTIN. Vurder samme merke/variant med formuleringforbehold. Ikke opprett ekstra testvare eller overskriv tidligere priser.
- https://oda.com/no/products/4786-philadelphia-philadelphia-original/
- https://www.mathem.se/se/products/5438-philadelphia-farskost-original-21/
- https://meny.no/varer/ost/smoreoster/kremost/philadelphia-4000339697908
- https://www.coop.se/handla/varor/ost/palaggsost/farskost/philadelphia-original-4000339697908/

## Bilder
Eldre eksport har tomt image_url for alle fire NO-produkter ovenfor og de to Nordby-produktene, men dagens bilde-status er ukjent. Søk live eksisterende bilder først: normalisert GTIN 4000339697908, 7310050001043, 7310050001982. Ikke kopier mellom pakningsstørrelser eller merkevarianter. Open Food Facts-tilgang blokkert i nettlesingen; ingen ny verifisert lisens. Produktbilder fra butikk/manufacturer er kun identitetsreferanse inntil brukstillatelse dokumentert. Ingen ny bildekopiering utført.

## Én avgrenset Base44-leseoppgave (DISCUSS, original Grensekurven)
Les kun de angitte 4 produkt-ID-ene og 4 observasjons-ID-ene for Jarlsberg og bacon i Prioritet 1, samt alle varepar som inneholder dem. Oppgi faktiske produktfelt, store_id, price, currency, price_basis, current, valid_until, is_demo/is_sample, bilde og bildeproveniens. Bekreft om parene allerede eksisterer, inkludert pending/rejected. For kaffene og Philadelphia, finn eksisterende poster via kildens ID + normalisert GTIN, rapporter eventuelle duplikater og observasjoner. Ikke opprett, rediger, arkiver, importer, godkjenn, publiser, kjør sync eller bruk testappen. Returner bare rapport og før-tall for Products/PriceObservations/ProductMatches hvis mulig. Eventuell skriveoppgave må vurderes separat på grunnlag av rapporten.
