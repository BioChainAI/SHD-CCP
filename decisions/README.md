# Decision paths

Open decisions for SHD-CCP and the Geometric Scripture work, one folder (a "path") per decision. Each path has a
README (question, options, method, evidence, recommendation) and a LOG (dated entries, newest first). The
interactive explainer at [`/decisions/`](index.html) reads the same options and lets you walk each path, compare
them, and export a log entry for your choice.

| Path | Question | Status | Recommended |
| :--- | :--- | :--- | :--- |
| [`D1-form-id-position/`](D1-form-id-position/) | Where the 4-bit Form ID sits | `[DECIDED]` 2026-12-12: bits 60–63 | Bits 60–63 |
| [`D2-share-alike-data/`](D2-share-alike-data/) | Whether CC BY-SA data may enter the chains | `[DECIDED]` 2026-12-12: A | Separate chains |
| [`D3-pilot-scope/`](D3-pilot-scope/) | Which passages the first chains carry | `[DECIDED]` 2026-12-12: B | Gen 1–11, John 1, Ps 119, Lam 1, Jer 10 |
| [`D4-overlay-signing/`](D4-overlay-signing/) | Who may sign overlays | `[DECIDED]` 2026-12-12: A | Open forks, curated default |
| [`forms/`](forms/) | Which Form each Platonic mode gives scripture | `[HEURISTIC]`; D1 settled at 60–63 | 0x5, 0x8, 0xF |
| [`COMPARISON.md`](COMPARISON.md) | How the four decisions compare | — | Decide D1 first |

## How to record a decision

1. Choose on the interactive page (your choice is kept in this browser only) and press **Export log entry**.
2. Paste the entry at the top of the path's `LOG.md`, set the README's status line, and open a pull request.
3. A decision is final when that pull request is merged. Nothing on the page changes the repository by itself.
