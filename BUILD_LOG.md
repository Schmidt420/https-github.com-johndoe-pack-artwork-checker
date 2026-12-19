# Build Log — PackProof (Project 03: Pack Artwork Checker & Version Tracker)

## 1. Architecture & Design Decision: Fixed Rules vs. AI

The brief asks: *"How the checking works, and which parts use fixed rules versus AI, is your design decision. Explain why."*

**Core principle:** Use **100% deterministic rules** for anything legally exact, numeric, structural, or security-critical; reserve **AI (LLM)** strictly for fuzzy human language meaning.

| Check Area | Rules | Approach | Why |
|---|---|---|---|
| Mandatory declarations (name, net qty & unit, MRP, "Inclusive of all taxes", batch no., mfg date, expiry, manufacturer address + PIN, mfg licence, customer care, directions, caution) | 1.1–1.10, 1.12 | **Fixed deterministic regex & exact master lookup** | Binary, legal requirements. An LLM can hallucinate or miss a missing PIN code; deterministic rules are instant, 100% reproducible, and explainable. |
| Ingredient list completeness & descending order | 1.11 | **Fixed sequence comparison against `product_master.csv`** | Order of ingredients reflects concentration and is a legal requirement. Index ordering check guarantees zero misses. |
| Text legibility / relative font size (MRP & Net Qty >= ingredient list) | 2.1 | **OCR bounding-box geometry (`bbox.y1 - bbox.y0`)** | Measures actual rendered pixel height of text lines from Tesseract.js rather than asking a vision model to "eyeball" font sizes. |
| Spelling of product name, ingredients & headings | 2.2 | **Deterministic Levenshtein similarity matching** | Catches transpositions/omissions like `Niacinamde` and `DIRECTONS` with exact expected vs. found diffs. |
| Prohibited medical & absolute claim words | 3.2, 3.3 | **Fixed banned-term lexicon** | Zero-tolerance compliance terms (`cure`, `cures`, `treat`, `100%`, `guaranteed`, etc.) must trigger deterministically every time, with an explicit exception when present in `approved_claims`. |
| Paraphrased / novel marketing claims | 3.1 | **Token overlap baseline + optional Gemini API** | Checking whether *"gives skin a healthy glow"* means the same as *"Boosts radiance"* is genuinely a semantic language problem where an LLM helps. It is optional and never overrides deterministic rejections. |
| Approval workflow, permissions, ordering & superseding | 4.1–4.5 | **Strict finite-state machine** | Pure code enforces exact 5-step order, required rejection comments, restart on new version, uploader self-approval block, and single `READY_TO_PRINT` version invariant. |
| Tamper-evident history | Outcome #3 | **SHA-256 hash-chained audit ledger (Web Crypto API)** | Every event hashes `prevHash + canonicalPayload`. Any quiet edit after the fact breaks verification immediately and flags `TAMPER DETECTED`. |

## 2. Tools & Stack Used

- **React 18 + TypeScript 5 + Vite 6**: Fast static single-page app architecture (zero mandatory backend, deployable directly to GitHub Pages, Vercel, or Netlify).
- **Tailwind CSS 3**: Warm editorial packaging-review UI with accessible contrast and clear hierarchy.
- **Tesseract.js 5**: Real client-side in-browser OCR for unseen artwork uploads and live re-scans, returning both text and bounding-box heights for Rule 2.1 legibility checks.
- **Web Crypto API (`crypto.subtle.digest('SHA-256')`)**: Native browser cryptography powering the tamper-evident hash-chained audit log.
- **Lucide React**: Crisp, consistent UI icons.
- **Optional Google Gemini REST API** (`gemini-2.0-flash`, user-supplied key in Settings): Optional semantic claim-paraphrase reviewer for Rule 3.1.
- **GitHub Actions**: Automated build + deploy workflow (`.github/workflows/deploy.yml`) for GitHub Pages.

## 3. Dataset Findings (A01–A12 & A02_v2)

Stored in `output/check_results.csv`:
- **Clean (`NONE`)**: `A01`, `A08`, `A12` (and revised `A02_v2`)
- **Flagged (9 artworks, 15 findings total)**:
  - `A02`: `MRP_MISMATCH` (Rule 1.3 — Rs 499.00 vs master Rs 449.00; fixed in `A02_v2`)
  - `A03`: `MISSING_NET_QUANTITY` (Rule 1.2)
  - `A04`: 2× `PROHIBITED_CLAIM` (Rule 3.2 "cures", Rule 3.3 "100% guaranteed")
  - `A05`: `MISSING_INGREDIENT` (Rule 1.11 — missing `Ascorbyl Glucoside`)
  - `A06`: `MISSING_EXPIRY` (Rule 1.7)
  - `A07`: 3× `SPELLING_ERROR` (Rule 2.2 — `Niacinamde` front, `Niacinamde` back, `DIRECTONS`)
  - `A09`: `NET_QUANTITY_MISMATCH` (Rule 1.2 — `200 g` instead of `200 ml`)
  - `A10`: `MISSING_MANUFACTURER` (1.8), `MISSING_MFG_LICENCE` (1.9), `MISSING_CUSTOMER_CARE` (1.10)
  - `A11`: `MISSING_INCLUSIVE_TAXES` (1.4), `MRP_TOO_SMALL` (2.1 — ~6px vs ~14px ingredient text)

## 4. What Isn't Finished (Honest Prototype Limitations)

1. **Client-side storage only (`localStorage`)**: Data, versions, and audit logs persist per browser rather than in a shared multi-user database. Two reviewers on different laptops do not yet see real-time updates from each other.
2. **Simulated role switcher (no real auth/SSO)**: Evaluators switch personas (`Design Lead`, `Brand Manager`, `Regulatory`, `Quality`, `Print Vendor`) in the header to test Rule 4 permissions. There is no real login, JWT, or server-side RBAC yet.
3. **Raster OCR vs. native print PDF inspection**: `tesseract.js` works well on clean PNG/JPG artwork flats, but real print files are multi-layer PDF/AI files with CMYK color profiles, bleed/trim boxes, spot varnishes, barcodes, and true vector font sizes (`pt`, not `px`).
4. **No automated email/Slack/WhatsApp notifications**: The app shows exactly *who* an artwork is waiting on and how long each step took, but does not yet send real reminders or escalations.
5. **Pre-verified baseline cache for instant initial load**: A01–A12 load instantly with verified baseline OCR outputs (though clicking **"Live OCR scan"** on any artwork or uploading any new image runs live `tesseract.js` in the browser).
6. **Optional AI claim review requires user API key**: Without a Gemini key in Settings, Rule 3.1 falls back to token-overlap paraphrase matching rather than full LLM semantics.
7. **Automated unit/integration test suite not yet added**: Verified via TypeScript strict checking (`tsc`), production build (`vite build`), and manual/visual walkthrough.

## 5. What I'd Do Next (Production Roadmap)

1. **Real backend + database + auth**: Move state to PostgreSQL (with append-only audit table + row-level security) or Supabase, enforce RBAC server-side with SSO (Google/Okta), and anchor audit hash roots externally for true legal immutability.
2. **Print-ready PDF parser**: Support PDF/X-1a and PDF/X-4 files directly using `pdf.js` / PyMuPDF to extract exact vector text, true font point sizes (`pt`), dieline/bleed/safe-zone margins, barcode readability (EAN-13), and CMYK ink coverage.
3. **Automated reviewer notifications & SLAs**: Email/Slack/WhatsApp webhooks when a step becomes active, plus automatic reminders if a reviewer takes longer than 24h.
4. **Pixel-level visual diff between versions**: Add an onion-skin / blink-compare slider (`A02 v1` vs `A02_v2`) highlighting every changed pixel so reviewers verify nothing outside the requested edit moved accidentally.
5. **Server-side OCR + vision-LLM hybrid pipeline**: Run high-accuracy OCR (Document AI / PaddleOCR / Textract) + Gemini structured claim review server-side so reviewers don't need API keys and checks finish in <3 seconds even on curved/low-contrast pack photos.
6. **Product Master sync & bulk CSV import**: Allow Regulatory/Ops to upload updated `product_master.csv` or sync directly from ERP/PLM, triggering automatic re-checks of in-flight artworks when an MRP or ingredient list changes.
7. **Automated CI test suite**: Add Vitest unit tests covering every rule ID (1.1–3.3), workflow permission edge cases (4.1–4.5), hash-chain tamper detection, and Playwright E2E flows.
