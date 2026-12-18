# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this project is

A student research project (NCKH) building a Chrome extension that warns users **before they type a password or OTP into a fake login page**, with a focus on Vietnamese banks, e-wallets, VNeID and public services. All documents, UI strings and code comments are in Vietnamese; keep new user-facing text and comments in Vietnamese.

This repo has no build system, package manager, linter or test suite. Folders are split by team member:

- `Quân/extension/` – the Chrome extension (MV3).
- `Linh/` – dataset collection and cleaning.
- `Tuấn Anh/` – feature survey (`Khao-sat-dac-trung.docx`).
- `ResearchInfo/` – market analysis and the agreed technical direction (`PhuongAn_*`, `DinhHuong_*`). Read `PhuongAn_Summary.docx` before designing new features.
- `sheet theo dõi/` – weekly task tracker (xlsx).

## Agreed design direction (from ResearchInfo)

- Detection runs **entirely on-device**; no browsing data leaves the machine.
- Pipeline: known-phishing list lookup (e.g. ChongLuaDao, Safe Browsing) → cheap URL score → deep analysis **only if the page has a password/OTP field** (field presence is a gate, not a feature, since real and fake login pages both have it) → warn on focus of the field, not on submit.
- The strongest signal is **brand vs. domain mismatch**: the page claims to be brand X but its *registrable domain* is not on X's verified official-domain list. Use the registrable domain (via tldts / Public Suffix List), never raw dot counts: `vpbank.vn-sc.top` has registrable domain `vn-sc.top`.
- Models must be small and portable to JS: logistic regression or GBDT only. Larger models are for comparison only.
- Two warning levels ("đáng ngờ" / "nguy hiểm") to limit false positives; a single false alarm on a real bank page is the main product risk.
- TLS certificate data is not available to extensions and is intentionally not used.

## Extension (`Quân/extension/`)

Plain MV3, no bundler. Load it via `chrome://extensions` → Developer mode → "Load unpacked" → select the `extension/` folder; reload there after edits. Debug the popup with right-click → Inspect on the popup.

- Permissions: `activeTab`, `scripting`, `storage`. Since v0.3.0 there is a content script (`content.js`, all frames, collects DOM signals only, never input values) and a module service worker (`background.js`) that runs `detect.js` (pure logic: brand claim vs. registrable domain, payment-gateway whitelist) with `brands.json` (seed list, needs verification via task T014) and stores the verdict in `chrome.storage.session` for the popup. Levels: khong-ap-dung / an-toan / dang-ngo / nguy-hiem. Current state (v0.9.0: pre-navigation blocking via DNR + onBeforeNavigate with `canh-bao.html`, typosquat.js, link guard in linkguard.js/links.js; DNR `requestDomains` must be ASCII/punycode): M0–M5 built and tested in real Chrome; see `Quân/HUONG-DAN.md`. Model: `model.js` + `data/model.json` (GBDT, threshold 0.95, only raises to dang-ngo together with ≥1 behaviour signal); optional server in `Quân/server/`; demo in `Quân/demo/`; training pipeline in `Quân/train/`. Note: paths contain non-ASCII (`Quân`), so compare `import.meta.url` with `pathToFileURL(argv[1]).href`, and copy the extension to an ASCII path for puppeteer `enableExtensions`. Behaviour analysis (groups B/C/D) lives in `features.js` (single regex-based extractor over an HTML string, shared by extension and training; spec and PhreshPhish validation in `Quân/extension/features.md`); the content script sends its result as `hanhVi` and `detect.js` only raises the level. `blocklist.js`/`urlScore.js` + `data/chongluadao-urls.txt` (BSD-3 snapshot, refreshed every 6h via alarms) are a first M3 draft. Tests: `node --test Quân/extension/tests/*.test.mjs`; old line: `node --test Quân/extension/tests/detect.test.mjs`; manual sample page: `tests/trang-gia-mau.html`. Since 0.4.0 (M2) focusing a sensitive field shows a Shadow-DOM overlay in the top frame (modal for nguy-hiem, banner for dang-ngo; "Luôn tin tưởng" stores the registrable domain in chrome.storage.local `tinTuong`). The overlay is untested in a real Chrome.
- `popup.js` is an ES module importing `vendor/tldts.js` (vendored minified tldts build, used with `allowPrivateDomains: true` so hosting suffixes like `pages.dev` count as public suffixes).
- `getFeatures()` computes the URL features listed in Tuấn Anh's survey (URL length in Unicode code points, hostname length, dots in hostname, IP host, registrable domain/subdomain).
- `inspectLoginFields()` is injected with `chrome.scripting.executeScript({ func })`, so it runs in the page context and **must be self-contained** (no closures over popup variables or imports) and return only serializable data. It resolves form `action` against `document.baseURI`, and only scans the top frame.
- `explainField()` compares page vs. form-target by hostname, then by registrable domain.

## Data (`Linh/`)

- `PhiUSIIL_Phishing_URL_Dataset.csv` (UCI, 235,795 rows) and `dataset_B_05_2020.csv` (Mendeley V3 part B, 11,430 rows, 87 features, string labels `phishing`/`legitimate`).
- **Label convention: 0 = phishing, 1 = legitimate** (PhiUSIIL's convention, adopted by the team). Don't flip it.
- `Thong-ke.ps1` (PowerShell) reads PhiUSIIL and writes `url-label.csv` (deduplicated `url,label`), `url-mau-thuan.csv` (URLs with conflicting labels, currently none) and `thong-ke.json` (counts + SHA-256 of the source). Run: `pwsh ./Linh/Thong-ke.ps1 [-InputFile <csv>]`. URLs are compared as exact, case-sensitive strings including query and fragment.
- Known Mendeley pitfalls: `login_form` actually flags forms posting to an external/empty action, `sfh` is 0 on every row (broken), and `shortening_service` substring-matches (e.g. `t.co` inside `microsoft.com`). The team plans to move to PhreshPhish (URL + HTML + date per sample).

## Evaluation conventions

- Compare URL-only vs. URL+form vs. URL+form+brand with the same model and test set.
- Test sets use a 1 phishing : 100 legitimate ratio; report recall at FPR 1% and 0.1% (0.1% is the primary target). Pick thresholds on validation, not test.
- Split by registrable domain and by time (train on older samples) to avoid memorization.
