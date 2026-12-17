# V4 final acceptance

Tested commit 656cb52e2f7ae901787ed1e2aee233ec7b2ab168. GitHub Actions 49981391981, job 154063068268, artifact 17083161364.

- 56/56 V3 historical paths and blobs identical; 47/47 V2 historical blobs retained. Lockfile unchanged (125 entries). No application modifications.
- npm ci PASS; 44/44 unit tests PASS (24 historical + 20 synthetic semantic oracle cases); 16/16 local Chromium tests PASS; build PASS; historical diff gate PASS.
- V4 offline report: {"files":0,"verifiedFiles":0,"bindings":0,"reactCalls":0,"viteTables":0,"viteStaticCalls":0,"productionRequests":0}. No actual original production bytes available in the two historical artifacts or supplied input. No production requests. Previous HTTP 403 BLOCKED unchanged.
- Synthetic fixtures demonstrate lexical binding selection, common shadowing cases, direct and explicit re-export React origins, canonical Vite helper structural matching and rejection cases. These are not production results or complete ECMAScript scope/dataflow acceptance. Runtime mutation, dynamic aliases, general minified JSX semantics, actual Vite tables, router/component contracts, CSS and visual parity remain HOLD.
- Artifacts verified: V2 zip f515cd20ea91a64dbb0021e51c118ea7104ac3ecb296cae533ea59562e1a5018; V3 zip 35d6d46b26978ba3ed9262cc2fba0e3bce9e807b83d7ef04551d270708e7b3c1. Final evidence-only commit does not alter tested executable files. No deployment.
