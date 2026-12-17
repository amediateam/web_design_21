# V10 reference records laboratory

Base fb8067e497af70eb41863b91b04e1c08b7c36607; append-only. V9 artifact 17084904056 downloaded; no original source bodies reported in its recorded acceptance. Production requests prohibited following prior HTTP 403. No native execution of supplied production code.

V10 adds modeled binding/property references, GetValue/PutValue, optional method receiver preservation, modeled function objects, call/apply/bind, ordinary constructors and instanceof, selected ToPrimitive/ToPropertyKey operations, symbol keys and iterator protocol, array length/index behavior including partial shrink failure. A separate ESM cell linker supports direct named scalar imports/reexports with explicit initialization schedules (not module evaluation, cycles/star/namespace/TLA semantics). Trusted fixtures only are evaluated natively. V8/V9 fixture expectations retested. No full ECMAScript conformance; numeric coercion, native prototypes/exotics, arbitrary global APIs, iterator close corner cases, constructor metadata, async, actual module evaluation and unsupported syntax remain unverified. Local production input metadata only; source/UI parity HOLD. No deployment.

Run npm ci; npm test; node tools/v10/offline.mjs [authorized local build directory]; npm run build; npm run test:browser.
