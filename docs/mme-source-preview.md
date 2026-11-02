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

Etter kodegjennomgang kan administrator bruke funksjonstesteren med tom JSON
`{}`. Vurder kilderesultatet før en eventuell separat importbestilling.
Prisregler, valutavakt og daglig kildeutvalg skal ikke endres for å kjøre prøven.

Produsentgrunnlag kontrollert 2. november 2026:

- [HiPP Norge 1](https://www.hipp.no/combiotikr/produkter/hipp-combiotikr-1/hipp-combiotikr-1-pulver-46577/)
  og [HiPP Norge 2](https://www.hipp.no/combiotikr/produkter/hipp-combiotikr-2/hipp-combiotikr-2-pulver-48444/).
- [HiPP Sverige 1, etikett](https://www.hippbarnmat.se/fileadmin/media/SE/products/product_pdfs/50911.pdf)
  og [HiPP Sverige 2, etikett](https://www.hippbarnmat.se/fileadmin/media/SE/products/product_pdfs/50910.pdf).
- [NAN Norge 1](https://www.nestlefamilynes.no/nan/nan-pro-1-800g)
  og [NAN Norge 2](https://www.nestlefamilynes.no/nan/nan-pro-2-800g).
- [NAN Sverige 1](https://www.nestlebaby.se/nan/nan-pro-1-800g)
  og [NAN Sverige 2](https://www.nestlebaby.se/nan/nan-pro-2-800g).
