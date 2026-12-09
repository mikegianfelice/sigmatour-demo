# SigmaTour

HouseSigma Builder Challenge prototype: turn multiple watched properties into one structured viewing tour request.

**Live demo:** [https://mikegianfelice.github.io/sigmatour-demo/](https://mikegianfelice.github.io/sigmatour-demo/)

**Not affiliated with HouseSigma.** Listings and customer data are fictional. Nothing is transmitted outside the browser.

## Try it (~2 minutes)

1. **Select all** → **Request a Tour** (or load **Saturday 10–4 (conflicts)** / **Saturday 10–4 (all fit)** from Sample scenario)
2. Optional: paste `I can see these homes Saturday between 10 and 4, but Salisbury is my favourite.` → **Parse expression**
3. Review feasibility — default path: Salisbury & Piccadilly compatible, Princess conflicts, Strand unverified
4. Submit the request
5. Switch to **Agent** → apply mock verifications → send itinerary (outside-window homes stay conflicts, not “verified available”)
6. Switch to **Buyer** → accept (partial if some homes excluded) or request changes with a note
7. Use **Reset Demo** anytime

## How it works

- Buyer multi-selects watched homes and submits one tour request (not four separate leads)
- Deterministic availability checks against mock fixtures; soft 8 AM–9 PM guardrail
- Outside-window showings are never treated as verified for the buyer’s window unless the buyer explicitly accepts that exception
- Buyer / Agent views share state in the same browser via `localStorage`
- Agent workspace is a conceptual handoff into existing ops tools — not a CRM rebuild

| Property | Default mock showing window |
| --- | --- |
| 449 Salisbury St | 10 AM–12 PM |
| 665 Piccadilly St | 12 PM–3 PM |
| 1178 Princess Ave | After 5 PM (conflicts with Saturday 10–4) |
| 760 Strand St | Unknown — seller approval required |

The **Saturday 10–4 (all fit)** sample overrides Princess to 3–4 PM and Strand to 1:30–3 PM so all four homes can be discussed inside the buyer window.

## Deploy

Pushes to `main` build a static site and publish to GitHub Pages via Actions.

Site: [https://mikegianfelice.github.io/sigmatour-demo/](https://mikegianfelice.github.io/sigmatour-demo/)
