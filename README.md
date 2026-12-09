# SigmaTour

HouseSigma Builder Challenge prototype: turn multiple watched properties into one structured viewing tour request.

**Live demo:** [https://mikegianfelice.github.io/sigmatour-demo/](https://mikegianfelice.github.io/sigmatour-demo/)

**Not affiliated with HouseSigma.** Listings and customer data are fictional. Nothing is transmitted outside the browser.

## Try it (~2 minutes)

1. On load, four homes are selected and **Request a Tour** is visible in the hero — click it
2. Continue through feasibility → review → submit
3. Open **Agent** → **Check availability & send itinerary**
4. Return to **Buyer** → **Accept proposed itinerary**
5. Optional: demo bar → **Saturday 10–4 (conflicts)** for the Princess/Strand exception interview path
6. Use **Reset** anytime

## How it works

- Buyer multi-selects watched homes and submits one tour request (not four separate leads)
- Default demo path uses Saturday 10–4 windows where all four homes fit, so an unguided click-through reaches confirmation
- Outside-window showings are never treated as available for the buyer’s window unless the buyer explicitly accepts that exception
- Buyer / Agent views share state in the same browser via `localStorage`
- Agent workspace is a conceptual handoff into existing ops tools — not a CRM rebuild

| Property | Base fixture window | Default demo override |
| --- | --- | --- |
| 449 Salisbury St | 10 AM–12 PM | (same) |
| 665 Piccadilly St | 12 PM–3 PM | (same) |
| 1178 Princess Ave | After 5 PM | 3–4 PM on the recommended path |
| 760 Strand St | Unknown | 1:30–3 PM on the recommended path |

The **Saturday 10–4 (conflicts)** sample restores Princess after 5 PM and unverified Strand for interview exception demos.

## Deploy

Pushes to `main` build a static site and publish to GitHub Pages via Actions.

Site: [https://mikegianfelice.github.io/sigmatour-demo/](https://mikegianfelice.github.io/sigmatour-demo/)
