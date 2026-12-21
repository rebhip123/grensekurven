# Beredskapsgren for fase 2 – ikke en ordinær release

Utgangspunkt: main ved 2c2660979b3e6384167aa912f0eb2a7c90b9a9a3.
Kompatibilitetskode: PR #95 ved a252cb3b02e5d65d932c5aa689677c631549e80e.

Denne grenen skal aldri flettes inn i main over PR #95. Den er et isolert
beredskapsgrunnlag: gammelt brukergrensesnitt, men behold skjemaet og
lagringskompatibilitet for tre svenske egenprisfelt i ShoppingListItems.
Også lokal gjesteliste beholder verdier ved avkryssing, antallsendring,
tillegging og Angre. Ikke bruk rå gjenoppretting av 2c26609 etter at nye
felt er tatt i bruk; det kan miste data.

## Før integrering av fase 2

- Ta sikkerhetskopi av data og konfigurasjon i et sikkert, tilgangsbegrenset
  miljø. Ikke legg personlige handlelister eller tokens i GitHub.
- Kontroller at de tre valgfrie feltene kan tilføyes uten endring i required
  eller RLS, og at eksisterende poster fortsatt kan leses.
- Kjør ekte innlogget test med to ulike kontoer; bruk ikke administrator som
  bruker B. Full UI-test i Base44 mot isolert miljø.
- Bekreft at denne grenen bygger, og kjør full testsuite og mobiltest i isolert
  miljø før den brukes til en tilbakeføring.
- Før produksjonspublisering: avtal tidspunkt og godkjenning.

## Hvis en tilbakeføring faktisk blir nødvendig

1. Stans ny publisering og avgrens problemet. Foretrekk en liten
   fremoverrettet feilretting hvis mulig.
2. Sikre et ferskt backup/snapshot av data, og ta vare på gjestelagring på
   den aktuelle enheten. Noter gjeldende commit og konfigurasjon.
3. Ikke fjern eller endre de tre personal_se_*-feltene. Ikke gjenopprett
   eller overskriv databasen bare for å rulle tilbake frontend.
4. Test den kompatible gamle koden mot en isolert kopi først. Bekreft
   lesing, avkryssing, antall, ny vare, sletting/Angre med egenpris/pant,
   gjesteliste og RLS. Den gamle UI-en viser/bruker ikke svensk egenpris;
   informér brukerne om dette før en eventuell tilbakeføring.
5. Publiser bare godkjent, testet tilbakeføringsversjon, ikke en rå revert
   av main. Bekreft etter publisering at felt fortsatt finnes og at
   oppdateringer ikke mister data.
6. Gå tilbake til fase 2 når årsaken er rettet; sjekk pris/dato/pant på
   de samme testlistene. Gjestelister er lokale per nettleser, ikke
   synkroniserte serverdata.

Denne grenen gir ingen garanti for gjenoppretting av allerede slettede
poster. Sikkerhetskopi, reelle integrasjonstester og særskilt godkjenning
er nødvendige. Ingen produksjonsdata eller Base44-publisering er del av
arbeidet med grenen.
