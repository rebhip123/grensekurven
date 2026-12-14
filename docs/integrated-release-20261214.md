# Integrated release candidate — 2026-12-14

This separate review branch preserves all code and assets from PR #50 (cc59257ddb1f3f0483a48966bacbe5e3af750c17), and the one newer main change (c06008073a0117aafc9679bbc508b629e8fe8c25) to package.json and package-lock.json (@base44/sdk ^0.8.67, previously ^0.8.65). Both package blobs matched the merge base on the candidate side, so the main versions are preserved exactly. This is not a deployment or production merge.

Previous candidate: 770 automated tests and three isolated browser widths passed (runs 49265828150 and 49265827995). Repeat all checks on this integrated candidate. A dependency update can affect live SDK behavior even if fixture-only browser tests pass.

Other drafts (#47 fuel, #48 admin, #49 exchange) are intentionally not integrated. Fuel and admin touch overlapping application code; require separate review and tests. Keep all prior branches and PRs intact.

Still blocked: verify actual Base44 app IDs and isolation; test real authentication, shopping persistence and external images; verify Base44 restore plan (local CSV restore is not equivalent); confirm safe rollout and explicit user approval. No production data or credentials included.

## Follow-up
Integrated head ea1da4ac2690eb9607e111c1b462430e80e58ee5 passed all 770 automated tests and production build (49266992458), separate catalogue run (49266992796), and all three isolated mobile widths (49266992586). The guest-mode fixture adds public browsing, local simulated login redirect, private-route and no-private-access assertions. It uses no real accounts or Base44 connection. Retest after this change; actual server access rules are still a separate gate.
