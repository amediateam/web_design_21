# V10 final acceptance

Tested commit 1740e751a9dbb1eb1e0b0bbaa7026e4d69028e8f. GitHub Actions 49988497601, job 154086187956, artifact 17085907899.

- 116/116 V9 historical paths and blobs identical; V8 107/107 retained. Lockfile unchanged (125 entries). Local application unchanged.
- npm ci PASS; 357/357 unit tests PASS (246 historical + 111 new); 16/16 local Chromium tests PASS; build PASS (1.00 s); historical diff gate PASS.
- Offline summary: {"production":{"files":0,"verified":0,"executed":0,"requests":0},"synthetic":{"newCases":36,"newMatched":36,"v9Cases":40,"v9Matched":40,"v8Cases":30,"v8Matched":30},"historical":{"lockEntries":125,"prior":{"newCases":40,"newMatched":40,"historicalCases":30,"historicalMatched":30}}}.
- 36 independent trusted native Node.js comparisons, 40 V9 and 30 V8 expected-result regressions, five extra tests (historical parenthesized optional method counterexample plus four module tests). One module test compares a scheduled cell update against native ESM live binding. Native and V10 return 7 for (o?.f)(); V9 returned TypeError. Historical files untouched.
- Scope: model reference records and selected function/constructor, coercion, array, symbol and iterator behaviors, not full ECMAScript conformance. Named module cells use explicit schedules, not actual module evaluation. Full namespace/star/cycles/TLA, arbitrary host APIs, proxies, classes, async, generalized coercion, arbitrary exotic objects and iterator close corner cases HOLD. No original source execution. Prior archive 17084904056 verified ZIP SHA256 7960676065043c3d3b6309aee8cb3d8f098809b9cece616b8c4262713a839568; report.json 113215 bytes SHA256 021bcfec8f9223fe5e51b40a14d6fc5c1f9fc1ac3ff476625def97f4efc76eb4; only metadata and synthetic cases.
- Original production files 0; production requests 0; previous HTTP 403 BLOCKED; source reconstruction and visual parity HOLD. No deployment. Evidence-only final commit changes no tested executable files.
