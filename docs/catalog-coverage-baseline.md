# Katalogdekning – kontroll av eksisterende eksport, 2. desember 2026
Ikke en live avlesning. Ingen CSV, bruker-IDer eller priser er kopiert til Git.
- Products_export.csv: 846 rader. Etter is_demo/is_sample-filter: NO 281, SE 562. 253 norske og 0 svenske rader har utfylt image_url (ikke kontrollert om lenken virker).
- 340 svenske rader, 340 unike GTIN-13, etter kontrollsiffer, manglende bilde, ekskludering av demo/sample/variantgruppe/usikker pakning/veievare og konservativt filter for lokale koder. Bildeoppslag ikke utført.
- ProductMatches_export.csv: 112 rader, 11 approved, 57 pending, 44 rejected. To pending-par med identisk gyldig GTIN (Starbucks Verona og Colombia kapsler), men norsk package_label er tom. Ikke godkjenn automatisk. Verifiser variant, størrelse og prisferskhet.
- Fem svenske bildekandidater har samme strekkode i norsk ikke-demo/sample katalog: Mutti Pastasås Bolognese 400 g, Barilla Pastasås Classico 400 g, Coca-Cola 10-pack 3300 ml, Starbucks Colombia 10 st, Starbucks Verona 10 st. Samme GTIN er kun kandidatbevis; kontroller emballasje og størrelse.
- Pepsi Max-gruppene i eksporten har flere rader uten barcode; bruk ikke generisk bilde for variantgrupper.
- Første mål: 100 verifiserte svenske bilder, 200 gode sammenligninger. Ikke en garanti om dekning eller rettigheter.
- Kilder: Open Food Facts (CC BY-SA bilder, ODbL database; bekreft full lisens, attribusjon og ev. emballasjerettigheter), Kassalapp kommersielle vilkår, Primat kommersielle vilkår og ingen inkluderte bilderettigheter.
- Ingen endring av produksjonsdata, importbudsjett eller tidsplan. Ingen betalt avtale.
