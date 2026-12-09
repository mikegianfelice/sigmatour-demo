# SigmaTour

HouseSigma Builder Challenge prototype: turn multiple watched properties into one structured viewing tour request.

**Live demo:** [https://mikegianfelice.github.io/sigmatour-demo/](https://mikegianfelice.github.io/sigmatour-demo/)

**Not affiliated with HouseSigma.** Listings and customer data are fictional. Nothing is transmitted outside the browser.

## Try it (~2 minutes)

1. **Select all** → **Request a Tour**
2. Optional: paste `I can see these homes Saturday between 10 and 4, but Salisbury is my favourite.` → **Parse expression**
3. Review feasibility (Salisbury & Piccadilly compatible, Princess conflicts, Strand unverified)
4. Submit the request
5. Switch to **Agent** → verify → send itinerary
6. Switch to **Buyer** → accept or request changes
7. Use **Reset Demo** anytime

## How it works

- Buyer multi-selects watched homes and submits one tour request (not four separate leads)
- Deterministic availability checks against mock fixtures; soft 8 AM–9 PM guardrail
- Buyer / Agent views share state in the same browser via `localStorage`
- Agent workspace is a conceptual handoff into existing ops tools — not a CRM rebuild

| Property | Mock showing window |
| --- | --- |
| 449 Salisbury St | 10 AM–12 PM |
| 665 Piccadilly St | 12 PM–3 PM |
| 1178 Princess Ave | After 5 PM |
| 760 Strand St | Unknown — seller approval required |

## Deploy

Pushes to `main` build a static site and publish to GitHub Pages via Actions.

Site: [https://mikegianfelice.github.io/sigmatour-demo/](https://mikegianfelice.github.io/sigmatour-demo/)
