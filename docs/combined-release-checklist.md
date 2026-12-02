# Samlet produksjonskandidat – Grensekurven
Denne grenen bygger på sikkerhetsrettelser og forbedret prisimport. Den kombinerer ferdigtestet bildevisning, babyfilter, grensehandelssnarveier og responsivt design. Ingen testkatalog, demoimport, produksjonsdata, nye bildelenker, endringer i tidsplaner eller nye nøkler skal følge med. Varslingsreduksjonen er ikke med i denne versjonen.
## Utgivelsesporter
- Full CI, låste avhengigheter, npm audit, byggekontroll og fravær av testkatalog.
- Base44 testapp: A/B/admin/utlogget, kontroll av listeeier, prisrapporter, hemmeligheter og planlagte jobber. Se security-release-checklist.md. Bevar eksisterende data; ingen test av skriving mot ekte brukeres data.
- Visuell test og lenker på mobil og PC, alle handlelisteflyter, norske og svenske priser, produktbilder og tomme tilstander.
- Før offentlig publisering: avklar datakildenes bruksvilkår, eksisterende bilderettigheter og MME-reglene (baby-category-release.md). Ingen nye bilder eller prisimporter i denne grenen.
- Kontroller sikkerhetskopi og gjenopprettingsplan. Sammenlign produksjonens gjeldende commit med forventet base. Publiser først etter godkjenning av kontrollpunktene.
