# SNEW V1 — public page scaffold / recovery audit

Status: PARTIAL. No original JS bytes obtained in the interactive environment (DNS lookup failed; web retrieval unavailable for JS and map). No conclusion that maps are absent. User supplied entry: https://snew.ai/assets/index-nqOizKbO.js. Public HTML text verified via web retrieval for /, /for, /for/jewelry, /categories, /categories/fashion, /library, /pricing, /about, /signup, /terms, /privacy. These are URL observations, not recovered React Router definitions. Public category labels and two plan amounts are observations. All JSX, route wiring, CSS, lazy boundaries, helpers and service guards are newly authored/inferred. No original module symbol is mapped yet. Dynamic slug variants are candidate routes; only two detail URLs confirmed. No backend API, credential collection, generation, billing or deployment. The repo is public: do not commit captured source, maps, secrets, or private data; collector outputs metadata only, with raw bytes kept in memory. Original layout/motion and auth remain HOLD. Build and tests require actual execution before acceptance.

## Module inventory

| Observed role | Proposed file | Evidence status |
|---|---|---|
| Marketing home | src/pages/Home.jsx | public page / inferred implementation |
| Category and library indexes | src/pages/Catalog.jsx | public pages / inferred |
| Category detail | src/pages/Detail.jsx | two observed URLs / inferred |
| Pricing | src/pages/Pricing.jsx | public prices / inferred |
| Legal and about | src/pages/Info.jsx | public routes / placeholder |
| Signup | src/pages/Signup.jsx | route only / disabled |
| Layout and navigation | src/components/Layout.jsx | public links / inferred |
| Catalog grid and FAQ | src/components/CategoryGrid.jsx, Faq.jsx | inferred |
| Routing | src/app/App.jsx, routes.js | inferred lazy split |
| Hook and utility | src/hooks/useDocumentTitle.js, src/utils/slugify.js | inferred |
| Service and config | src/services/creativeService.js, src/config/runtime.js | deliberate fail-closed stub |
| Styles | src/styles/global.css | inferred, not parity |

## Acceptance

Source map retrieval, AST module boundaries, production API contracts, visual parity, browser parity: HOLD. CI will report only actual results. No source-map recovery percentages without bytes.

## Run

Node 22; npm install; npm test; npm run build; npm run dev. Python 3: npm run audit. Audit emits evidence/inventory.json (metadata). No automatic deployment.
