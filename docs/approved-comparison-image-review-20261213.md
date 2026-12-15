# Approved comparison image review — 2026-12-13
Read-only review of Products_export (27)(1).csv (1006 rows) and ProductMatches_export (23).csv (249 rows). 135 approved pairs link 216 distinct products; all product IDs present. Raw nonempty image_url counts: both sides 27, one side 61, neither 47. 133 distinct linked products have empty image_url. These counts do not establish photo quality, successful downloads, or visual coverage in the draft. Reviewed the 47 both-empty pairs against existing selectors and curated reference rules. Not a live render/test.

## Priority remaining gaps
- Grandiosa pizzarull mozzarella and ham: 6b1302f93f8626c6adaf03ee / 6add044aa1bbb99de4fbcf11 (both 155 g). Do not show ordinary round pizza.
- Ready-to-drink NAN Pro 2: 6b12fe85b0d4879cbc42b306 / 6b12fe86fdda4cbb6d0b3253 (6 x 200 ml). Do not show powder.
- Duck breast: 6b129f4ebea9e04792c1a943 / 6b0d03b77e79729d475b2f01 (raw frozen; variable weight).
- Whole turkey: 6b129f4ebea9e04792c1a941 / 6b0d03b5ffa5c9afdef1e6be (raw frozen, variable weight). Do not show breast roast.
- Libero wipes: 6b12fe83d7853ec83e8754d6 / 6b12fe8379200a021f9c0437 (existing vector). Baby cereal and fruit pouches likewise currently share generic babyfood drawings; consider distinct references.
- Oats 500 g: this change adds a generic licensed dry-oat serving photo to both reviewed IDs. No reuse of the submitted 1 kg branded pack. Existing good photos preserved.
- Match quality hold for human review: 6adcd4d5d110bf71f72e0972 (Bananer 300 g, NO) / 6adcd437a929146f5c8c4913 (Matbanan 300 g, SE). No match or price edits; ordinary bananas and plantains should not be visually equated.
- Several other both-empty pairs already have suitable shared generic illustrations or reviewed references (coffee, soft drinks, feta, mince, sliced chicken, soy sauce, candy). No new blanket mappings.

## Validation and limitations
Only draft branch changes. External source license and 330 px oat thumbnail inspected; external availability in app not tested. Own photo has priority. No writes to Products, PriceObservations or ProductMatches. No merge or deployment. Automated tests and visual mobile review required before release.
