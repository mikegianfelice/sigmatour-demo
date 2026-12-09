# SigmaTour

HouseSigma Builder Challenge prototype: turn multiple watched properties into one structured, constraint-aware viewing tour request.

**Not affiliated with HouseSigma.** All listings, customers, and availability data are fictional. Nothing is transmitted outside the browser.

## Setup

```bash
npm install
npx playwright install chromium   # first time only, for e2e tests
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The app opens directly into the Watched Properties experience.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Local development |
| `npm run build` | Production build |
| `npm run start` | Serve production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript `--noEmit` |
| `npm test` | Unit tests (Vitest) — scheduling validation & NL parser |
| `npm run test:e2e` | Playwright browser tests (desktop + mobile) |

## Deploy to GitHub Pages

This app uses a static export (`output: "export"`) and deploys via GitHub Actions on every push to `main`.

1. In the repo on GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Push to `main` (or run the **Deploy GitHub Pages** workflow manually).
3. Site URL: [https://mikegianfelice.github.io/sigmatour-demo/](https://mikegianfelice.github.io/sigmatour-demo/)

Local static preview:

```bash
GITHUB_PAGES=true GITHUB_REPOSITORY=mikegianfelice/sigmatour-demo npm run build
npx serve out
```

## Deploy to Vercel (optional)

Vercel still works if preferred: import the repo, framework preset **Next.js**, no env vars required. For Vercel you can omit `GITHUB_PAGES` so `basePath` is not applied.

## Demo walkthrough (&lt; 2 minutes)

1. Click **Select all**, then **Request a Tour (4)**.
2. Optionally paste: `I can see these homes Saturday between 10 and 4, but Salisbury is my favourite.` → **Parse expression**.
3. **Review feasibility** — Salisbury & Piccadilly compatible, Princess conflict, Strand unverified.
4. Continue → **Submit tour request**.
5. Switch to **Agent** → **Apply mock verifications** → resolve Strand/Princess → **Send itinerary to buyer**.
6. Switch to **Buyer** → accept or request changes.
7. Use **Reset Demo** or a **Sample scenario** to start over.

## Architecture decisions

- **Next.js App Router + TypeScript + Tailwind + shadcn/ui + Lucide** for a Vercel-ready UI close to HouseSigma’s desktop look (teal brand, property cards, watched list).
- **Local JSON-style fixtures** (`src/lib/fixtures.ts`) for properties, travel minutes, and customer data — no database, auth, or paid APIs.
- **`localStorage`** (`sigmatour:v1`) shares buyer/agent state in one browser; refresh preserves the request; Reset clears it.
- **Deterministic validation engine** (`src/lib/validation.ts`) distinguishes compatible windows, conflicts, unknown showing/agent availability, and soft 8 AM–9 PM guardrails. It never invents verified availability or silently changes preferences.
- **Transparent NL parsing** (`src/lib/nl-parser.ts`) for a small grammar of date/time/priority phrases — explicitly not an LLM or SigmaAI.
- **Buyer / Agent switcher** keeps one consolidated tour request (not four leads). Agent view is labeled as a conceptual handoff into existing ops tools (Follow Up Boss / BrokerBay / ShowingTime), not a CRM rebuild.
- **Statuses:** Draft → Requested → Under review → Changes proposed → Confirmed / Cancelled.

### Mock availability (challenge fixtures)

| Property | Mock showing window |
| --- | --- |
| 449 Salisbury St | 10 AM–12 PM |
| 665 Piccadilly St | 12 PM–3 PM |
| 1178 Princess Ave | After 5 PM |
| 760 Strand St | Unknown — seller approval required |

Default Saturday **10 AM–4 PM**: Salisbury & Piccadilly individually compatible; Princess conflicts; Strand requires verification. Individual compatibility does not guarantee a single itinerary.

## Known prototype limitations

- No real MLS, calendars, notifications, payments, or authentication.
- No route optimization (any order is labeled provisional).
- Travel times and viewing durations are illustrative mocks.
- Agent confirmation is simulated; “Mark confirmed” stays blocked while required approvals are unresolved.
- Photos are locally stored Unsplash stock images, not the real listing photos.
- State is per-browser only.

## Scope intentionally excluded

Real MLS integration, live booking, production database, MCP server, chatbot replacement, CRM replacement, and production scheduling platform features.
