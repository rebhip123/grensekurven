# Lesende kildeprøve for HiPP- og NAN-pulver

`previewMmeSources` undersøker bare de returnerte svarene fra dagens Primat-demo.
Funksjonen kan kjøres manuelt med POST av en innlogget administrator. Den er ikke koblet
til forsiden, importknapper, prisjobben eller noen tidsplan.

Den utfører nøyaktig to faste GET-kall, `q=hipp` og `q=nan`, uten URL-er eller
søkeord fra kallet. `redirect: "manual"` støttes av Base44s edge-miljø og avviser
3xx-svar uten å følge dem. Hvert kall har 15 sekunders tidsgrense,
svaret begrenses til 2 MiB og høyst 250 rader undersøkes fra hvert svar.

Resultatet viser navnetreff for HiPP Combiotik 1/2 og NAN PRO 1/2. Det skiller
oppgitt pulver, drikkeklar, motstridende og ukjent form. Gram alene beviser ikke
pulver. GTIN, mengde, priser, valuta, vilkår og prisdato gjengis fra kilden;
lesetidspunkt blir aldri en erstatning for manglende kontrolltidspunkt. `recorded`
betyr bare at datoen er gyldig og ikke framtidig etter eksisterende datovakt;
en gammel dato blir ikke en fersk pris.

`ok` betyr at begge svar kunne leses, `partial` at ett kunne leses og `error`
at ingen kunne leses. Ugyldig JSON, feil dataformat, HTTP-feil og tidsavbrudd
rapporteres som kildefeil. Ingen treff betyr bare ingen treff i det returnerte,
begrensede demoutvalget, aldri at varen ikke finnes i svenske butikker.

Dette er ingen identitetsgodkjenning eller prissammenligning. Svenske
produsentreferanser er 600 g for HiPP og 800 g for NAN, men den faktiske
markeds-/oppskriftsversjonen må vurderes separat. Funksjonen skriver ingen
produkter, observasjoner, koblinger, kurser eller logger til appdatabasen og
sender ingen e-post. Den bruker ingen AI-integrasjon. Backend-/nettverksforbruk
er fortsatt underlagt plattformens vanlige vilkår.

Administrator kan åpne **Admin → HiPP og NAN – kildekontroll** og trykke
**Kontroller HiPP og NAN**. Panelet gjør ingen kildekall ved åpning eller
faneaktivering. Knappen kaller bare `previewMmeSources` med tom JSON `{}`;
funksjonstesteren kan fortsatt brukes til samme lesende kontroll.
Vurder kilderesultatet før en eventuell separat importbestilling.
Prisregler, valutavakt og daglig kildeutvalg skal ikke endres for å kjøre prøven.

Panelet skiller navnetreff, tomt demoutvalg og kildefeil. Det viser kildens egne
prisdatoer separat fra kontrollens kjøretid, rå prisbeløp med faktisk oppgitt
valuta, medlems-/flerkjøpsvilkår og dokumentert tørrvekt separat fra kildens
volum. Ved manglende valuta står det «valuta mangler»; ingen NOK-omregning
eller besparelse vises. Produktvurderingen regnes på nytt fra råfeltene med
samme `reviewMmeProduct`; en vedlagt vurdering kan ikke overstyre konflikter.
Panelet har ingen import- eller godkjenningshandling. Et nytt kontrollforsøk
fjerner det gamle resultatet, også dersom det nye forsøket feiler.

## Dokumentert tørrvekt, uten import

Hver rad har nå en separat `product_review`. Den følgende, avgrensede listen
er dokumentert på forhandlerens egne produktsider 2. november 2026:

| Mål | Svensk GTIN | Pulverets nettovekt | Produktdokumentasjon |
|---|---|---|---|
| HiPP Combiotik 1 | 4062300365667 | 600 g | [Apotea](https://www.apotea.se/hipp-combiotik-1-pulver-600-g) |
| HiPP Combiotik 2 | 4062300365681 | 600 g | [Apotea](https://www.apotea.se/hipp-combiotik-2-pulver-600-g) |
| NAN PRO 1 | 8445290382825 | 800 g | [Apotea](https://www.apotea.se/nestle-nan-pro-1-800-g) |
| NAN PRO 2 | 8445290179715 | 800 g | [Apotea](https://www.apotea.se/nestle-nan-pro-2-800-g) |

Dette er produktdokumentasjon, ikke Apotea-priser. Det returnerte Primat-beløpet
beholder sin opprinnelige kilde og prisdato. Dokumentert nettovekt legges ikke
inn i råfeltene `amount_reported`/`unit_reported`, som fortsatt kan vise
4651/4478/6200 ml. Volumet brukes aldri som pulvervekt, og det regnes ingen
enhetspris eller besparelse her.

Bare den konkrete GTIN-en kan få dokumentert tørrvekt. Motstrid i navn, merke,
trinn, vekt, form, oppgitt land eller flerpakning gir konflikt og ingen
`dry_weight_g`. NAN HA, drikkeklare og 1,2 kg-varianter erstatter ikke 800 g.
`form_reported` og `form_from_evidence` skilles, så gram alene fortsatt ikke
blir en påstand om pulverform. Dette er en begrenset produktkontroll, ikke
garanti for alle mulige motstridende fritekster eller medisinsk likeverdighet.
Alle rader beholder `requires_market_pair_review`, `can_import: false` og
`can_compare: false`.

Kontrollen dekker også flerpakning som bare er oppgitt i pakningsetiketten,
for eksempel `2 x 800 g`, `2-pack` og `2 st`. Slike rader får konflikt selv
om varenavnet sier 800 g og strekkoden er kjent. Navn og pakningsetikett
undersøkes hver for seg, slik at MME-trinn 2 ikke blir et pakningsantall ved
å kobles til ordet «pack» i et annet felt.

`currency_status` er `missing`, `reported_sek` eller `unexpected`. Bare
uttrykkelig SEK i kilderaden gir `currency_code: "SEK"`; manglende valuta
fylles ikke inn fra kjede eller land. Primats [offisielle API-dokumentasjon](https://primat.nu/api)
og [OpenAPI-kontrakt](https://primat.nu/api/v3/openapi.json), lest 2. november,
beskriver svenske priser, men produkt-/prisfeltene angir ingen valutakontrakt.
SEK som valutakode for disse radene er derfor fortsatt et åpent punkt før
registrering. Ingen konto, API-nøkkel, betalt prøveperiode eller leverandørkontakt
er opprettet for denne kontrollen.

Prøven bevarer også tilbudets `price`, `label`, `valid_from` og `valid_until`,
samt vanlig og medlemsbetinget flerkjøp separat. De velges ikke som grunnlag og
omregnes ikke; vilkårene skal ikke forsvinne under en senere vurdering.

Produsentgrunnlag kontrollert 2. november 2026:

- [HiPP Norge 1](https://www.hipp.no/combiotikr/produkter/hipp-combiotikr-1/hipp-combiotikr-1-pulver-46577/)
  og [HiPP Norge 2](https://www.hipp.no/combiotikr/produkter/hipp-combiotikr-2/hipp-combiotikr-2-pulver-48444/).
- [HiPP Sverige 1, etikett](https://www.hippbarnmat.se/fileadmin/media/SE/products/product_pdfs/50911.pdf)
  og [HiPP Sverige 2, etikett](https://www.hippbarnmat.se/fileadmin/media/SE/products/product_pdfs/50910.pdf).
- [NAN Norge 1](https://www.nestlefamilynes.no/nan/nan-pro-1-800g)
  og [NAN Norge 2](https://www.nestlefamilynes.no/nan/nan-pro-2-800g).
- [NAN Sverige 1](https://www.nestlebaby.se/nan/nan-pro-1-800g)
  og [NAN Sverige 2](https://www.nestlebaby.se/nan/nan-pro-2-800g).
