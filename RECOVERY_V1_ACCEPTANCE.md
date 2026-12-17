# V1 actual CI acceptance

Run: https://github.com/amediateam/web_design_21/actions/runs/49978839108
Artifact: 17080794717. Source commit: f8b5d179833bfe18375bd2c6f6cb4503ccdbd918.

- 100 bounded requests, 78 JS and 17 CSS successful responses; 99 HTTP 200, 1 HTTP 404.
- Entry: 441012 bytes, SHA-256 de77fe634ef20afea45b145708a0c9e54c0b4d633449bf7b87aaf71dabf5a554; Vite marker observed.
- Entry adjacent map: HTTP 404; 0 valid maps in sampled responses. Other map probes remain HOLD due to queue limit.
- 1805 candidate edges (1590 unique typed edges); 635 distinct unvisited edge targets. Literal matches are not AST imports. Queue count 1577 includes duplicates.
- 5/5 unit tests and Vite build PASS for scaffold. Browser/visual parity NOT RUN. npm lockfile not yet committed.
- Original source bodies were processed transiently; original code not transcribed. Chunk-map.json proposes filenames by observed chunk names, not implementation parity. Candidate targets under src/features are not yet implemented.
- No authentication, billing or production API operations; no deployment.

Evidence inventory contains public asset metadata, not original code. See RECOVERY_V1.md for initial scope before CI.
