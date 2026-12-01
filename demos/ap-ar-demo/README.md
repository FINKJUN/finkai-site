# AP / AR agent demo (anonymised)

A clickable demo of an AP vendor-portal + payment-run workflow and an AR collections
workflow for an Indian, SAP-run, listed manufacturer/EPC company, with a Tamil/English
voice agent, journeys, rules of engagement, an AP/AR cost–benefit and a market map.

**The data is modelled, not real.** It was shaped on a real SAP ledger to keep realistic
proportions, then every company, customer and vendor name was replaced with a fictional
one, all party codes and document numbers (PO, GRN, SAP document, invoice) were
transformed, amounts were scaled by a fixed factor, counts were adjusted, and bank and
site details were made generic. Any resemblance to a real party is coincidental.

- Open `standalone.html` in a browser (rebuild with `./build.sh` after editing `index.html`).
- No server, database or AI call: everything runs in the page. The voice demo uses the
  browser's built-in speech; neural voices (Sarvam / ElevenLabs) are a production option.

Screens: Command centre · Vendor portal (helpline, escalations, proforma advances) ·
AP workbench · Contracts & LD · Payment run (due this run, holds, internal actions,
carry-forward) · Getting vendors to upload · Customer portal · Collections & interest ·
Voice agent · Journeys · Rules of engagement · Process flows · Cost–benefit (AP · AR) ·
Market map.
