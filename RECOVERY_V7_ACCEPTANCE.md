# V7 final acceptance

Tested commit 1faa5d2a78e44efc7e43402b576f388fcf79f6a1. GitHub Actions 49984375056, job 154072821901, artifact 17084675765.

- 87/87 V6 historical paths and blobs identical, historical V5 77/77 unchanged. Lockfile unchanged (125 entries). Local app unchanged.
- npm ci PASS; 131/131 unit tests PASS (98 historical + 33 new); 16/16 local Chromium tests PASS; build PASS (1.08 s); historical diff gate PASS.
- Offline summary: {"production":{"files":0,"verified":0,"jsModules":0,"regions":0,"errors":0,"requests":0},"synthetic":{"irGraphs":2,"scalarPhis":3,"loopPhis":2,"memoryPhis":2,"counterexamplesHeld":2,"wideningStatus":"INDUCTIVE_INTERVAL","wideningIterations":4},"historical":{"exports":200,"dynamicSites":13,"lockEntries":125,"priorDifferential":26}}.
- Explicit graph laboratory: 16 independently enumerated DAGs validate dominator sets; 2 IR graphs yield 3 scalar phis (2 loop phis) and 2 global memory phis. Widening converges in 4 iterations on fixture. These do not demonstrate production JS lowering or all possible CFG correctness.
- Native counterexamples: loop TDZ raises ReferenceError, V6 incorrectly returns 7, V7 guarded interpreter returns HOLD. Finally override returns 2 natively; V7 returns HOLD rather than evaluating unsupported semantics. Historical V6 implementation retained; use V7 guarded entry point for these checks. Full JS soundness not certified.
- Allocation-site heap, single memory token, exit-reaching postdominance, closure capture metadata, call graph transitive summaries and syntactic exception inventory are bounded/subset analyses; no full JS exception graph or executable closure environment.
- Original production files 0; production requests 0; previous HTTP 403 BLOCKED, source reconstruction HOLD. No deployment. Evidence-only final commit changes no tested executable files.
