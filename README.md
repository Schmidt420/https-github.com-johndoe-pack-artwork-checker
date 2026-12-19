# PackProof — Pack Artwork Checker & Version Tracker

A working prototype for **Project 03: Pack artwork checker and version tracker**. Checks product packaging artworks (front & back panels) against Indian cosmetics labelling rules (`data/rules.md`) and master SKU data (`data/product_master.csv`), and tracks every version through a **5-step tamper-evident human approval workflow**.

## Features

- **Instant automated compliance checking (Rules 1.1–3.3)**
  - Mandatory declarations: product name, net quantity & liquid/solid unit check, MRP, *"Inclusive of all taxes"*, batch no., manufacturing date, expiry/*use before*, manufacturer address & 6-digit PIN, mfg. licence number, customer care details, directions & cautions.
  - Full ingredient list verification against `product_master.csv` — detects missing ingredients **and** wrong descending order.
  - **Legibility check (Rule 2.1)**: compares OCR bounding-box text heights of MRP and Net Qty against ingredient list text.
  - **Spelling check (Rule 2.2)**: Levenshtein fuzzy matching flags typos in product name, ingredients, and headings (e.g., `Niacinamde`, `DIRECTONS`).
  - **Claims check (Rules 3.1–3.3)**: flags medical/therapeutic and absolute/guarantee words deterministically, with optional Gemini API paraphrase review for Rule 3.1.
- **Unseen artwork upload with live in-browser OCR (`tesseract.js`)**: drag-and-drop any PNG/JPG, auto-detect the matching product, inspect flagged regions, and log findings immediately.
- **Strict 5-step human approval workflow (Rule 4)**
  - Ordered sign-off: `Design Lead → Brand Manager → Regulatory → Quality → Print Vendor`.
  - Never marks an artwork "Ready to print" without all 5 human approvals.
  - Blocks uploader self-approval (Rule 4.4), blocks out-of-order sign-off (Rule 4.1), requires rejection comments (Rule 4.2), restarts at Step 1 on new versions (Rule 4.3), and automatically supersedes older ready-to-print versions (Rule 4.5).
  - Tracks exact step durations and who each artwork is waiting on.
- **Tamper-evident SHA-256 audit ledger**: every event is cryptographically chained (`prevHash → hash`). Includes one-click verification and a **"Test tamper check"** simulator.
- **CSV & JSON exports**: export `check_results.csv` (`artwork,error_type,detail`) for A01–A12 or any individual artwork, plus the full JSON audit trail.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

### Production Build

```bash
npm run build
npm run preview
```

## Deploy to a Live Link

This repo includes `.github/workflows/deploy.yml` for **GitHub Pages**:

1. Push this repository to GitHub (`main` branch).
2. In your GitHub repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. The workflow builds and publishes your live link at `https://<your-username>.github.io/<repo-name>/`.

You can also import the repository directly into **Vercel** or **Netlify** with default Vite settings (`npm run build`, output directory `dist`).

## Repository Structure

```
├── src/
│   ├── engine/
│   │   ├── ruleEngine.ts        # Deterministic rules 1.1–3.3 & fuzzy spelling
│   │   ├── ocrChecker.ts        # Live Tesseract.js OCR + optional Gemini claim check
│   │   ├── workflow.ts          # Strict 5-step Rule 4 approval state machine
│   │   └── auditChain.ts        # SHA-256 hash-chained tamper-evident ledger
│   ├── components/              # ArtworkViewer, ApprovalTimeline, AuditIntegrityPanel, modals
│   ├── data/seedData.ts         # Product master, personas, rules catalog, seeded A01–A12 + A02_v2
│   └── utils/exportCsv.ts       # CSV / JSON exporters
├── public/data/                 # Bundled artwork PNGs, product_master.csv, rules.md
├── output/check_results.csv     # Required batch report for A01–A12
├── .github/workflows/deploy.yml # Automatic GitHub Pages deployment
└── BUILD_LOG.md                 # Rules vs AI decisions, tools, limitations & roadmap
```

## Docs

- See [`BUILD_LOG.md`](./BUILD_LOG.md) for the full design rationale (fixed rules vs. AI), tools used, current limitations, and next steps.
- See [`output/check_results.csv`](./output/check_results.csv) for the A01–A12 compliance results.
