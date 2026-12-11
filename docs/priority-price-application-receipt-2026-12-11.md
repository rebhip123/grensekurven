# Priority price batch — owner-reported live application, 2026-12-11

The owner relayed the Base44 read-only control and subsequent authorized two-row application. This is an application receipt, not an independent live database query. The v2 JSON remains immutable evidence of the pre-application state, not an import payload.

## Applied; do not replay predecessor IDs

| Product | Predecessor (historical) | Successor (current, owner-reported) | Change |
|---|---|---|---|
| Ytterøy naturell chicken breast, 1.4 kg, Oda | 6b1301ebf01f0bfaca3200f0 | 6b1bdc1791b28341743fe387 | 185.70 → 174.50 NOK/package; 124.64 NOK/kg |
| Löfbergs filter coffee, 450 g variant group, Nordby Supermarket | 6b163deeb379e39c78c7e520 | 6b1bdc1791b28341743fe388 | 49.95 SEK unchanged; max 6 packs per household, variant text; through 2026-12-13 |

Base44 reported both sources rechecked Dec 11 and old rows retained as history. Exact successor timestamps and full field values were not provided. Do not fabricate them. Coffee remains a variant group and is not admitted to the unconditional filter coffee group. Chicken is an existing reviewed product; the new observation must pass all existing eligibility guards at runtime.

## Reconciliation

| Entity | Before | After |
|---|---:|---:|
| Products | 973 | 973 |
| PriceObservations | 1620 | 1622 |
| Current PriceObservations | 1289 | 1289 |
| Historical PriceObservations | 331 | 333 |
| ProductMatches | 217 | 217 |
| Stores | 218 | 218 |

Reported counts reconcile with two new observations and two retired predecessors: 1289 + 333 = 1622. No images, product identities, matches, stores or other price rows changed per Base44. Nothing published. Image count not re-reported; do not claim fresh independent count.

Remaining 11 rows in v2 batch not applied in this round: ten reconfirm-only and Pepsi Max price successor. No blanket refresh approved. Earlier live preflight reported newer Swedish confirmation times; use exact row IDs and never roll timestamps back. Pepsi remains blocked pending reviewed deposit evidence and safe integration. Do not change pack_count or duplicate Majesty identities in this round. Coca-Cola Zero 9 L remains uncreated.

Next: obtain only a fresh PriceObservations export (no need to export unchanged tables again) to inspect successor rows, refresh the 17-group coverage assessment and design a separate conditional coffee offer display using actual fields. Full native CI, mobile preview, SDK reads, and approved merge/release remain pending. No production writes by this GitHub documentation step.
