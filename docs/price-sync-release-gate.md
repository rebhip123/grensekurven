# Prissynk – stoppunkt før produksjonsendring

Status 14. desember 2026. Ingen produksjonsendringer eller nye kildekall i denne kontrollen.

## Det som faktisk er observert

- GitHub main: eksisterende DailyPriceSync kl. 06.00 Europe/Oslo; backend henter kurs, svenske tilbud og MENY, med valgfri Kassalapp hvis nøkkel finnes.
- Siste eksport: 1 008 produkter, 1 700 prisobservasjoner og 250 koblinger.
- 33 svenske store_offers-rader (11 per butikk) og 23 MENY-rader har confirmed_at 14. desember, fetched_at rundt 05.05 UTC. Svenske tilbud har frist 20. desember. Ingen duplikater i de 33 dedup_key-verdiene.
- 56 utløpte store_offers-rader er fortsatt is_current=true; 6 tilsvarende Oda/Mathem-rader. Utløpsdato må fortsatt håndheves ved lesing. Ingen sletting eller masseoppdatering.
- Tidspunktene er forenlige med den gamle dagsjobben, men eksport og repository bekrefter ikke faktisk aktiv Base44-jobb, autorisasjon, kostnad eller gjenbruksrett.

## Ikke publiser den stablede kladden som helhet

PR #63 erstatter den gamle dagsjobben med kun valutakurs. Senere kladder arver endringen. En samlet publisering kan derfor stoppe eksisterende oppdatering av butikktilbud og MENY-priser.

Før utrulling:
1. Les faktisk workflow, siste kjøringer og SyncLogs i Base44; ingen aktivering eller endring i denne kontrollen.
2. Avklar vilkår for systematisk innhenting og offentlig gjenbruk per kilde. Tilgang til offentlig side er ikke i seg selv tillatelse. Ingen nye abonnementer eller kontakt uten godkjenning.
3. Lag en isolert releasekandidat fra verifisert produksjonsgrunnlag. Ikke overskriv eksisterende workflow eller fjern fungerende autoriserte kilder uten en eksplisitt beslutning. Skill valutajobb fra butikkjobber bare når erstatningen er testet.
4. Test import i Test Data, inkludert innlesing av vilkår, ID-stabilitet, bilder, koblinger, utløpsdatoer og delvise kildefeil. Dokumenter resultat før produksjon.
5. Godkjenn plan, kostnader og tilbakeføring før publisering. Behold historikk og eksisterende poster.

Mål: svenske lokale tilbud først; norske priser som referanse. Prioritert kø er en lesende kontroll, ikke en aktiv prissynk.
