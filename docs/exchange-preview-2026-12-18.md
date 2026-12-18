# Exchange safety recovery — read-only preview (2026-12-18)

Selectively recovered from review/exchange-safe-20261212. The original daily price sync, shared exchange.ts, legacy fetchExchangeRate handler, workflow and original alert tests stay unchanged (the consolidated release check pins their hashes). The earlier integrated branch is an ancestor, but its safety helper was not present on current main.

The new admin-only previewExchangeRate function reads the official Norges Bank SEK/NOK series (NOK per 100 SEK) and compares it against the currently saved singleton SEK row. It cannot write; apply requests are refused. Its UI is opt-in; opening the admin page does not run the new check. Legacy manual update and daily writer continue to operate as before. No new schedule is installed.

Recovered parser refuses stale, future, malformed or implausible observations. A duplicate, incomplete response, older source, or inconsistent same-date observation is held for review. The previously tested writer is retained only as a helper for future isolated testing, with preview as its default; it is not connected to a production endpoint. The PR source check only contacts public Norges Bank and never connects to Base44.

Before connecting validation to the daily writer: verify live response and preview in isolated Test Data, confirm exact existing rate row and API shape, check cost and schedule, explicitly approve changes to the protected original sync, and verify the existing workflow and notification behavior. Do not add a second writer. Norges Bank provides indicative mid-market rates, not necessarily the card/bank settlement rate.
