# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this project is

A student research project (NCKH) building a Chrome extension that warns users **before they type a password or OTP into a fake login page**, with a focus on Vietnamese banks, e-wallets, VNeID and public services. All documents, UI strings and code comments are in Vietnamese; keep new user-facing text and comments in Vietnamese.

No build step and no runtime dependencies; Node 20+ only. `package.json` exists just for scripts: `npm test` (unit tests, `node --test tests/*.test.mjs`), `npm run demo`, `npm run server`, `npm run test:e2e` (needs `npm install` for puppeteer-core). CI runs `npm test` on Node 20 and 22. Layout is by function:

- `extension/` – the Chrome extension (MV3), with `data/` (ChongLuaDao snapshot, `model.json`) and `vendor/tldts.js`.
- `server/` – optional server; reads the blocklist and model from `extension/data/`, its own private blocklist from `server/data/noi-bo.txt`.
- `demo/` – demo pages and `serve.mjs`.
- `training/` – PhreshPhish feature extraction and GBDT training.
- `tests/` – unit tests (import `../extension/...`), `fixtures/`, `e2e/` puppeteer scripts. `tests/e2e/kiem-tra-tu-dong.mjs` predates v0.9.0 pre-navigation blocking and fails on the redirected demo hosts; `kiem-tra-truoc-khi-tai.mjs` is current.
- `data/` – `raw/` and `processed/` URL datasets (see `data/README.md`); `scripts/` – data scripts.
- `docs/` – demo guide, behaviour-feature spec (`dac-trung-hanh-vi.md`), screenshots, and `research/` (market analysis and the agreed technical direction). Read `docs/research/phuong-an-tom-tat.docx` before designing new features.

## Agreed design direction (from docs/research)

- Detection runs **entirely on-device**; no browsing data leaves the machine.
- Pipeline: known-phishing list lookup (e.g. ChongLuaDao, Safe Browsing) → cheap URL score → deep analysis **only if the page has a password/OTP field** (field presence is a gate, not a feature, since real and fake login pages both have it) → warn on focus of the field, not on submit. **v0.10 deliberately relaxes the gate for the ML model**: 71% of PhreshPhish phishing pages have no sensitive field in their HTML, so the model scores every page and warns on load when such a page is flagged; brand and behaviour rules still use the gate.
- The strongest signal is **brand vs. domain mismatch**: the page claims to be brand X but its *registrable domain* is not on X's verified official-domain list. Use the registrable domain (via tldts / Public Suffix List), never raw dot counts: `vpbank.vn-sc.top` has registrable domain `vn-sc.top`.
- Models must be small and portable to JS: logistic regression or GBDT only. Larger models are for comparison only.
- Two warning levels ("đáng ngờ" / "nguy hiểm") to limit false positives; a single false alarm on a real bank page is the main product risk.
- TLS certificate data is not available to extensions and is intentionally not used.

## Extension (`extension/`)

Plain MV3, no bundler. Load it via `chrome://extensions` → Developer mode → "Load unpacked" → select the `extension/` folder; reload there after edits. Debug the popup with right-click → Inspect on the popup.

- Permissions: `activeTab`, `scripting`, `storage`. Since v0.3.0 there is a content script (`content.js`, all frames, collects DOM signals only, never input values) and a module service worker (`background.js`) that runs `detect.js` (pure logic: brand claim vs. registrable domain, payment-gateway whitelist) with `brands.json` (seed list, needs verification via task T014) and stores the verdict in `chrome.storage.session` for the popup. Levels: khong-ap-dung / an-toan / dang-ngo / nguy-hiem. Current state (v0.11.0 redesigns warnings around user psychology; v0.10.0 adds whole-page ML scoring; v0.9.0: pre-navigation blocking via DNR + onBeforeNavigate with `canh-bao.html`, typosquat.js, link guard in linkguard.js/links.js; DNR `requestDomains` must be ASCII/punycode): M0–M5 built and tested in real Chrome; see `docs/huong-dan-demo.md`. Model (v0.10, see `docs/bao-cao-nang-cap-v0.10.md`): `model.js` + `data/model.json` = sparse LR over hashed tokens (`token` from features.js, 2^18 buckets) stacked as `m_tu_ngu` into a GBDT (300 trees, depth 4, min_samples_leaf 50); scores EVERY page (not only pages with sensitive fields), thresholds `nguong_dang_ngo`/`nguong_nguy_hiem` picked on a time-based validation split; never fires alone on payment gateways, official brand domains or `data/mien-pho-bien.txt` (CrUX top-10k registrable domains, except user-content hosts); medium behaviour rules need model ≥ 0.5. End-to-end eval that runs the real detect.js: `training/danh-gia-dau-cuoi.mjs`; optional server in `server/`; demo in `demo/`; training pipeline in `training/`. Compare `import.meta.url` with `pathToFileURL(argv[1]).href` (the checkout path may be non-ASCII), and copy the extension to an ASCII path for puppeteer `enableExtensions` (newer puppeteer also needs `pipe: true`). Behaviour analysis (groups B/C/D) lives in `features.js` (single regex-based extractor over an HTML string, shared by extension and training; spec and PhreshPhish validation in `docs/dac-trung-hanh-vi.md`); the content script sends its result as `hanhVi` and `detect.js` only raises the level. `blocklist.js`/`urlScore.js` + `data/chongluadao-urls.txt` (BSD-3 snapshot, refreshed every 6h via alarms) are a first M3 draft. Tests: `npm test`; manual sample page: `tests/fixtures/trang-gia-mau.html`. Warning UI (v0.11, research basis and measurements in `docs/thiet-ke-canh-bao.md`): `thong-diep.js` (pure, tested) turns detection reasons into plain Vietnamese (action-first title, concrete consequence, ≤2 reasons, registrable domain split for bolding, official brand domain as safe alternative, situational tip; no jargon in the main text); `giao-dien-canh-bao.js` (content script, closed Shadow DOM, shared by content.js, linkguard.js and `canh-bao.html`) renders 4 kinds: block page, nguy-hiem modal shown on page load (page blurred, bypass hidden under details and gated by retyping the domain), dang-ngo callout anchored to the focused field, dang-ngo top bar for model-only pages without fields; link dialog. On a flagged page the service worker tells every frame to lock text inputs (beforeinput/keydown/paste/drop + value restore for IME composition) until the user decides; decisions are remembered per domain for the session (`xacNhan` in storage.session); trusted domains also get a DNR allow rule (id 5000). `thong-ke.js` counts warning shows/decisions/time on device only (no URLs), shown and exportable in options. Buttons carry `data-hd` for tests; e2e: `tests/e2e/kiem-tra-canh-bao.mjs` (reads closed shadow roots via CDP `DOM.getDocument` pierce), before/after measurement: `tests/e2e/do-canh-bao-truoc-sau.mjs`. Keep red only for nguy-hiem, the safe button first and focused, and the warning text free of technical terms (unit test enforces).
- `popup.js` is an ES module importing `vendor/tldts.js` (vendored minified tldts build, used with `allowPrivateDomains: true` so hosting suffixes like `pages.dev` count as public suffixes).
- `getFeatures()` computes the URL features listed in the feature survey (`docs/research/khao-sat-dac-trung.docx`) (URL length in Unicode code points, hostname length, dots in hostname, IP host, registrable domain/subdomain).
- `inspectLoginFields()` is injected with `chrome.scripting.executeScript({ func })`, so it runs in the page context and **must be self-contained** (no closures over popup variables or imports) and return only serializable data. It resolves form `action` against `document.baseURI`, and only scans the top frame.
- `explainField()` compares page vs. form-target by hostname, then by registrable domain.

## Data (`data/`)

- `raw/PhiUSIIL_Phishing_URL_Dataset.csv` (UCI, 235,795 rows, gitignored, download it) and `raw/mendeley-dataset-b-2020.csv` (Mendeley V3 part B, 11,430 rows, 87 features, string labels `phishing`/`legitimate`).
- **Label convention: 0 = phishing, 1 = legitimate** (PhiUSIIL's convention, adopted by the team). Don't flip it.
- `scripts/thong-ke-phiusiil.ps1` (PowerShell) reads PhiUSIIL and writes to `data/processed/`: `phiusiil-url-label.csv` (deduplicated `url,label`), `phiusiil-url-mau-thuan.csv` (URLs with conflicting labels, currently none, gitignored) and `phiusiil-thong-ke.json` (counts + SHA-256 of the source). Run: `pwsh ./scripts/thong-ke-phiusiil.ps1 [-InputFile <csv>] [-OutDir <dir>]`. URLs are compared as exact, case-sensitive strings including query and fragment.
- Known Mendeley pitfalls: `login_form` actually flags forms posting to an external/empty action, `sfh` is 0 on every row (broken), and `shortening_service` substring-matches (e.g. `t.co` inside `microsoft.com`). The team plans to move to PhreshPhish (URL + HTML + date per sample).

## Evaluation conventions

- Compare URL-only vs. URL+form vs. URL+form+brand with the same model and test set.
- Test sets use a 1 phishing : 100 legitimate ratio; report recall at FPR 1% and 0.1% (0.1% is the primary target). Pick thresholds on validation, not test.
- Split by registrable domain and by time (train on older samples) to avoid memorization.
