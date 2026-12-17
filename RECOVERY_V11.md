# SNEW V11 — Final recovery readiness audit

Base a9bcca9f714ae891721a7d291a5a4f1eacfeff3f. All historical paths retained; V1 three recorded changes in V2; V2–V10 append-only. Ten GitHub artifacts downloaded and checked for CRC and SHA-256; manifest records archive and member hashes. V1/V2 production observations are deduplicated by exact URL and response hash; HTTP 403 remains BLOCKED. The repository does not contain original production bodies. No source, pixel, behavior or motion parity claim.

Semantic limitations retained: V1/V2 incomplete production crawl, no valid maps, regex candidates not AST imports; V3 minified aliases not semantic names; V4 lexical scope/provenance and canonical Vite subset, not all JS; V5 CFG/alias analysis incomplete for closures, abrupt effects; V6 bounded finite domains not general abstract interpretation; V7 explicit IR only, global memory partition and syntactic exceptions; V8 subset lexical runtime and completion routing; V9 object and host model incomplete; V10 references, selected coercions, iterators and named cell linking, not full ESM evaluation or ECMAScript. No interpreter extension. Earlier counterexamples remain regression fixtures. Local browser tests only exercise scaffold, not production.

Import gate: provide authorized ZIP with original site-relative names (assets/... etc). Explicit --authorized required. Reject unsafe names, duplicate entries, special/encrypted members and oversized archive contents; compare exact path, size and SHA-256 against historical HTTP 200 records; unknown/mismatched files quarantined as metadata, never extracted or executed. This is a metadata gate, not a guarantee of archive safety or provenance for unknown files; review before sharing paths or source. No network request to snew.ai. Keep archive local. A matching hash confirms bytes, not source equivalence; subsequent AST/CSS reconstruction and original visual comparison needed. Unknown source maps remain quarantined pending explicit review.

Commands:
python tools/v11/audit.py /path/to/downloaded-ci-artifacts
python -m unittest discover -s tools/v11 -p 'test_*.py'
python tools/v11/archive_gate.py /path/to/authorized-build.zip --authorized --output /tmp/ingestion.json
npm ci; npm test; npm run build; npm run test:browser

Next gate: receive authorized build; verify matching bodies; inspect maps locally; recover module edges/component boundaries/CSS; compare against authorized original screenshots/runtime. Stop further speculative interpreter development. No deployment.

Initial V11 CI 49990567919 stopped on V10 ZIP hash mismatch. Local ZIP manifest retained; CI now records the actual ZIP size/hash and distinguishes packaging differences from exact member identity. All member names, lengths, hashes and CRCs remain mandatory; mismatched member content fails audit. ZIP mismatch is not closed as byte-identical.

Diagnostic CI 49990697010 confirmed all 13 member hashes. The V10 ZIP discrepancy was a transcription typo in the V11 manifest, corrected against the independently downloaded ZIP and the CI report. Strict ZIP identity is required again.
