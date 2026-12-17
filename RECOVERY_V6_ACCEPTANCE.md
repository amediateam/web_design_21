# V6 final acceptance

Tested commit 2ff026042e1be8f52c2c10673bbd2306abc65839. GitHub Actions 49983106356, job 154068667254, artifact 17084286335.

- 77/77 V5 historical paths and blobs identical; historical V4 66/66 retained. Lockfile unchanged (125 entries). Local app unchanged.
- npm ci PASS; 98/98 unit tests PASS (68 historical + 30 new); 16/16 local Chromium tests PASS; build PASS (810 ms); historical diff gate PASS.
- Offline report: {"production":{"files":0,"verified":0,"jsModules":0,"callSites":0,"phiNodes":0,"components":0,"errors":0,"requests":0},"synthetic":{"programs":10,"completeDomains":10,"cases":26,"completedCases":26,"callSites":4,"phiNodes":1,"mutationEvents":8,"componentCandidates":2},"historical":{"exports":200,"dynamicSites":13,"lockEntries":125}}.
- Synthetic laboratory: 10 handwritten programs, 26/26 finite-domain cases matched against native JavaScript, 4 lexical call sites, 1 structured phi, 8 simulated mutation events, 2 React contract candidates. No original production bytes analyzed or executed. No production network requests. Earlier HTTP 403 remains BLOCKED.
- Scope limits: statement CFG and region-level call/return summaries, acyclic structured SSA, bounded concrete finite-domain enumeration rather than general abstract interpretation, simulated own-property heap rather than global points-to, lexical closure candidates rather than executable closures, lexical component contracts rather than original runtime contracts. General semantics and source reconstruction HOLD.
- No deployment. Final evidence-only commit changes no executable files.
