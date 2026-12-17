# V11 final recovery readiness acceptance

Tested commit 3da0c494d190824b3d3e23cca81dc1e7db8d02a6, run 49991078481, job 154094621895, artifact 17087905092.

- 126/126 V10 blobs retained; V1 31 paths retained (28 byte-identical), V2–V10 historical files all retained byte-identical. No interpreter/app/lockfile change.
- Strict ZIP SHA-256 10/10, member SHA-256 and CRC 13/13, historical source metadata 106 observations / 103 unique URLs / 99 unique HTTP 200; 78 JS and 17 CSS; no observed body hash conflicts. Original bodies 0. No production requests.
- Initial CI 49990567919 failed on a manually transcribed V10 ZIP hash. Diagnostic run 49990697010 passed member checks, exposed typo; corrected manifest from downloaded bytes and restored strict archive identity. Final strict CI 49991078481 passed all checks. No actual changed archive identified.
- npm ci PASS, 357/357 historical JS unit tests PASS, 12/12 Python audit tests PASS, 16/16 local Chromium tests PASS, 385/385 total; Vite build 1.07 s. All runtime historical expectations preserved; no new interpreter functionality.
- Local archive gate tested on fixtures only. No authorized original build supplied. Full ECMAScript, original components, routing/API, CSS, visual and motion parity remain HOLD. Prior HTTP 403 BLOCKED. Next step: authorized local build ZIP, hash gate, then evidence-driven recovery. No deployment.

Summary: {"artifactsVerified":10,"bodyHashConflicts":0,"dynamicSites":13,"exports":200,"historicalFilesIdentical":126,"httpObservations":{"200":101,"403":1,"404":4},"lockEntries":125,"membersVerified":13,"observations":106,"originalBodiesAvailable":0,"originalEntrySha256":"de77fe634ef20afea45b145708a0c9e54c0b4d633449bf7b87aaf71dabf5a554","productionRequestsV11":0,"unique200":99,"uniqueCss200":17,"uniqueDynamicTargets":12,"uniqueJs200":78,"uniqueUrls":103,"zipExact":10,"zipPackagingDifferences":0}
