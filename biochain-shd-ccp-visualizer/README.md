# BioChain AI · SHD-CCP architecture visualizer (pinned copy)

This folder is a byte-for-byte copy of the BioChain AI · SHD-CCP architecture visualizer: an interactive page in
which two agents start from the same 64-bit seed (8 octants × 8 codons) and only the rule travels between them, as
an 8-byte delta opcode. It has a rule engine, a codon register, delta telemetry, a sech resonance oscilloscope, a
delta change-log and a five-step explainer tour.

Status: an illustration. Its telemetry figures come from display formulas in the page, not from measurements of
SHD-CCP, and its codon word and opcodes are its own: they are not an RFC 01 tile layout, a Form ID assignment (D1)
or a `shdccp/2` stream packet (RFC 07). The root's README gives the formulas.

**Do not edit `index.html` or `verify.mjs` here.** The root copy and its version ledger live in
[BioChainAI/BioChain-AI, `biochain-shd-ccp-visualizer/`](https://github.com/BioChainAI/BioChain-AI/tree/main/biochain-shd-ccp-visualizer);
change it there, add a ledger entry, then copy the files here and update `VENDOR.json`.

| File | Role |
| :--- | :--- |
| `index.html` | The visualizer, identical to the root's for the version in `VENDOR.json`. |
| `VENDOR.json` | The pin: the version and the SHA-256 of each file, which must match that version's entry in the root's `VERSION.json`. |
| `verify.mjs` | `node verify.mjs` checks the pin offline; `node verify.mjs --online` (or `--root <path to the root folder>`) also checks it against the root ledger. |

Live: <https://biochainai.github.io/SHD-CCP/biochain-shd-ccp-visualizer/>
