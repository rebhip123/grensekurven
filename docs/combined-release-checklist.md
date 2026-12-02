# Samlet produksjonskandidat – Grensekurven
Denne grenen bygger på sikkerhetsrettelser og forbedret prisimport. Den kombinerer ferdigtestet bildevisning, babyfilter, grensehandelssnarveier og responsivt design. Ingen testkatalog, demoimport, produksjonsdata, nye bildelenker, endringer i tidsplaner eller nye nøkler skal følge med. Varslingsreduksjonen er ikke med i denne versjonen.
## Utgivelsesporter
- Full CI, låste avhengigheter, npm audit, byggekontroll og fravær av testkatalog.
- Base44 testapp: A/B/admin/utlogget, kontroll av listeeier, prisrapporter, hemmeligheter og planlagte jobber. Se security-release-checklist.md. Bevar eksisterende data; ingen test av skriving mot ekte brukeres data.
- Visuell test og lenker på mobil og PC, alle handlelisteflyter, norske og svenske priser, produktbilder og tomme tilstander.
- Før offentlig publisering: avklar datakildenes bruksvilkår, eksisterende bilderettigheter og MME-reglene (baby-category-release.md). Ingen nye bilder eller faktiske prisimporter utført i denne grenen.
- Kontroller sikkerhetskopi og gjenopprettingsplan. Sammenlign produksjonens gjeldende commit med forventet base. Publiser først etter godkjenning av kontrollpunktene.

## Samlet kandidat – utvidelse 2. desember 2026
Kandidat inkluderer prioriterte daglige søkeord (samme budsjett, ingen endring av tidsplan), separat offline bildeverktøy (ikke en appintegrasjon), forbedret Kassalapp-parser, baby-søk, direkte tillegg fra søk og ny NOK-rangering. Den nyere søk/handleliste-oppdateringen beholdes; baby-snarveien er flettet inn i den. Ikke kopiert arbeidsgrenenes midlertidige workflow-trigger, men aktivert offline- og sikkerhetstester på release-grenen. PR14/15/17 hadde vellykkede tester separat; dette er ikke godkjenning av samlet kandidat. PR16 og nyeste søk-/prisplan trenger felles CI. Produksjons-main ikke endret. Ingen live import eller publisering. Bildeverktøyet må fortsatt kjøres med avklart kildetilgang; MME offentlig visning, kilderettigheter, test mellom to ulike brukere, faktisk brukerflyt og visuell test forblir utgivelsesporter.
