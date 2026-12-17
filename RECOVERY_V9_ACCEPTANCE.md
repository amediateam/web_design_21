# V9 final acceptance

Tested commit a88dc2ea71c2f276a42fb78180e14d3dd85afdd5. GitHub Actions 49986395664, job 154079377104, artifact 17084904056.

- 107/107 V8 historical paths and blobs identical; V7 98/98 retained. Lockfile unchanged (125 entries). Local application unchanged.
- npm ci PASS; 246/246 unit tests PASS (172 historical + 74 new); 16/16 local Chromium tests PASS; build PASS (936 ms); historical diff gate PASS.
- Offline summary: {"production":{"files":0,"verified":0,"executed":0,"requests":0},"synthetic":{"newCases":40,"newMatched":40,"historicalCases":30,"historicalMatched":30},"historical":{"lockEntries":125,"prior":{"cases":30,"complete":30,"throws":8,"scalarIR":2,"loopPhis":2,"exceptionGraphs":3,"exceptionEdges":47}}}.
- 40 new trusted fixtures independently compare V9 scalar results to native Node.js, 30 historical V8 expectations reproduced by V9, and 4 additional guard tests. Historical V8 tests also run in full suite. The V6 TDZ regression and finally override remain corrected.
- Object identity, selected descriptor operations, inherited receiver/accessors, prototype cycle rejection, destructuring, default/rest parameters, method/arrow this, optional chain propagation, own-key order, and narrow modeled global resolution accepted only on tested subset. No full ECMAScript object or host-global conformance: unsupported native prototypes, proxies, symbols, custom iterators, exotic objects, arbitrary coercion, property-reference corner cases (including parenthesized optional method references), host APIs, general function objects, async/ESM, and array methods remain HOLD. Missing host bindings are simulated as absent, not native host parity. No arbitrary host invocation or native execution of production code.
- Original production files 0; production requests 0; previous HTTP 403 BLOCKED; source reconstruction and visual parity HOLD. No deployment. Evidence-only final commit changes no tested executable files.
