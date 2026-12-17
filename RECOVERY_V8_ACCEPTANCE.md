# V8 final acceptance

Tested commit 508c7312dce7db5cc47270706784005bb3ac3569. GitHub Actions 49985466131, job 154076381060, artifact 17084374913.

- 98/98 V7 historical paths and blobs identical; historical V6 87/87 retained. Lockfile unchanged (125 entries). Local app unchanged.
- npm ci PASS; 172/172 unit tests PASS (131 historical + 41 new); 16/16 local Chromium tests PASS; build PASS (1.01 s); historical diff gate PASS.
- Offline summary: {"production":{"files":0,"verified":0,"executed":0,"requests":0},"synthetic":{"cases":30,"complete":30,"throws":8,"scalarIR":2,"loopPhis":2,"exceptionGraphs":3,"exceptionEdges":47},"historical":{"lockEntries":125,"prior":{"exports":200,"dynamicSites":13,"lockEntries":125,"priorDifferential":26}}}.
- 30/30 native differential fixtures match completion kind, scalar value or error class. The V6 repeated-block TDZ counterexample is corrected by separate V8 lexical environment implementation: native and V8 ReferenceError, V6 erroneously 7, V7 HOLD. Finally override native and V8 return 2, V7 HOLD. Historical code unchanged.
- Two scalar JavaScript IR graphs lowered, two loop phis; three completion-aware structural exceptional CFG fixtures, 47 edges. Graphs are conservative may-throw structure, not proof of path feasibility or complete ECMAScript lowering. Runtime supports a bounded subset, not full JS: objects, host globals/builtins, var, classes, async, modules, and other unsupported features remain unverified. Only fixed fixtures executed natively. Host-global behavior not modeled; do not interpret arbitrary production code.
- Original production files 0; production requests 0; previous HTTP 403 BLOCKED; original source and visual parity HOLD. No deployment. Evidence-only final commit changes no tested executable files.
