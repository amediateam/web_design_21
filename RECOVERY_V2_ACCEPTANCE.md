# V2 first-run acceptance and local follow-up

Run 49979573135, artifact 17083145038, commit 0317c951614c427cc683369d84e8ce3868ef6e6a.

Actual: 6 requests, 2 HTTP 200, 3 HTTP 404, 1 HTTP 403. Stopped scheduling after restriction. 4 map probes, 0 valid maps; 726 queued addresses not visited. Entry SHA-256 equals V1. 1 JS AST parsed, 13 AST import edges, 12 unresolved import targets; 235 total edges (234 unique typed). No CSS AST input, no path literal hits, no landing AST. V1 evidence unchanged. 11/11 tests and build PASS. Chromium install failed because Playwright 1.55.0 does not support ubuntu26.04-x64; browser tests skipped. Audit artifact is metadata only. Do not retry blocked source access automatically.

Follow-up: commit generated npm lockfile from CI stdout (parsed as lockfileVersion 3); pin Ubuntu 24.04; use npm ci. Both V1 and V2 production audit jobs now require explicit workflow dispatch so normal pushes cannot re-request production after 403. Local landing split preserves V1 markup and has filename-role evidence only, not original source semantics. Local browser tests require separate acceptance. Original maps, full graph, CSS design, router, hooks/state/props/API and visual parity remain HOLD/BLOCKED.

## Final local acceptance

Run 49979777810, tested commit 576689d8fbabed0ce19ed100565b900c1ded78a8. npm ci PASS; V1 evidence/test/collector diff gate PASS; 12/12 unit tests PASS; Vite build PASS; Chromium install on Ubuntu 24.04 PASS; 12/12 local browser tests PASS. Production audit intentionally skipped, so the 403 HOLD/BLOCKED is unchanged. Compared base tree: 31/31 paths retained, 28/31 blobs byte-identical, 3 intentional edits (package.json, V1 workflow, Home.jsx). No historical evidence changed. No original browser comparison performed. Final evidence-only commit does not change tested executable files.
