# SHD-CCP

Landing portal and documentation hub for the **SHD-CCP** protocol (the 64-bit Einstein Tile) and the **Geometric Engine**. The site is served from this repository via GitHub Pages.

## Ecosystem

The protocol, the reference engine, the language bindings, the application layer and the course are split across a 5-layer federated set of repositories. All of them are anchored by a single spec repo:

| Layer | Repository | Role |
| :---: | :--- | :--- |
| 0 | `SHD-CCP/geometric-engine-spec` | RFCs 00–06, golden test vectors, Lean 4 proofs. **The source of truth for the Geometric Engine.** |
| 1 | `SHD-CCP/geometric-engine` | Python reference implementation and vector generator |
| 2 | `SHD-CCP/geometric-engine-{c,rust,java,elixir,js}` | Native bindings, certified against the Layer 0 vectors |
| 3 | `BioChain-AI/biochain` | Application and governance platform (aspirational; the working application is [BioChainAI/BioChain-AI](https://github.com/BioChainAI/BioChain-AI)) |
| 4 | `Owl-Academy/geometric-engine-course` | Livebooks, simulators, walkthroughs (aspirational; the working course site is [BioChainAI/Owl-Academy](https://github.com/BioChainAI/Owl-Academy)) |

These repositories are currently staged under [`Geometric_Engine/ecosystem/`](Geometric_Engine/ecosystem/); none has been split out or published yet. See [`Geometric_Engine/ecosystem/README.md`](Geometric_Engine/ecosystem/README.md) for the architecture, the conformance pipeline, how to split each folder into its own repo, and where the work lives today.

RFC 07, the specification of the `shdccp/2` biochain stream that Owl-Academy grows, and its contract vectors live in [BioChainAI/SHD-CCP-core](https://github.com/BioChainAI/SHD-CCP-core) under CC0-1.0, except a fragment of `contract_vectors/schema.json` copied from this repository, which stays MIT (see SHD-CCP-core's `NOTICE`). This repository keeps RFCs 00–06 as they are. A `shdccp/2` stream packet is a 64-bit word, but it is not an RFC 01 tile ([RFC 07 section 14](https://github.com/BioChainAI/SHD-CCP-core/blob/main/rfcs/07_shdccp2_contract.md#14-identifiers-that-cannot-be-read-as-one-another-non-normative)).

*The Geometric Engine of Time* is the title of the chronometric 5-tier orbital calculator module inside the engine (RFC 05).

## Kernel Ontology

[`SHD-CCP_Kernel_Ontology/`](SHD-CCP_Kernel_Ontology/) is the registry of 64-bit kernel layouts, one per Form ID. Each layout moves through an agent-driven pipeline: Incubator `[OPEN]`/`[HEURISTIC]`, then Validation Matrix `[COMPUTED]`, then Certified Standard `[PROVEN]`, which requires machine-checked Lean proofs.

## Visualizations in this repo

- [`Geometric_Engine/Geometric_Engine_Tutorial.html`](Geometric_Engine/Geometric_Engine_Tutorial.html)
- [`Visualization_Repository/Lattice_Architecture/72-node_Tri_stream_animation.html`](Visualization_Repository/Lattice_Architecture/72-node_Tri_stream_animation.html)
- [`Simulations/Hyper-Sim/Decoder/`](Simulations/Hyper-Sim/Decoder/)
- [`scripture-geometry-explorer/`](scripture-geometry-explorer/): the Scripture geometry explorer, a first-person 3D introduction to language as geometry on SHD-CCP tiles and the five modes. A pinned copy of the root in [BioChainAI/BioChain-AI](https://github.com/BioChainAI/BioChain-AI/tree/main/scripture-geometry-explorer); see its `VENDOR.json`.
- [`biochain-shd-ccp-visualizer/`](biochain-shd-ccp-visualizer/): the BioChain AI · SHD-CCP architecture visualizer, an interactive illustration of two agents that share one 64-bit seed and exchange only 8-byte delta opcodes. A pinned copy of the root in [BioChainAI/BioChain-AI](https://github.com/BioChainAI/BioChain-AI/tree/main/biochain-shd-ccp-visualizer); see its `VENDOR.json`.

## LLM system prompts

[`prompts/`](prompts/) holds five Markdown system prompts that teach a language model the guide's SHD-CCP model, from the core bootloader to a single master bundle. Module 08 of the guide lists that folder live through the GitHub API and falls back to the site's own copy. See [`prompts/README.md`](prompts/README.md) for how to use and add them.

## Developer hub

SHD-CCP development is coordinated on Discord. The homepage's **SHD-CCP developer hub** section ([`#devhub`](https://biochainai.github.io/SHD-CCP/#devhub)) shows the invite after a short check on the 64-bit cube: the visitor lights the three codons that glow in a target cube, and the invite appears. The invite is sealed in the page (`data-sealed`) and never written as plain text, so crawlers that harvest links from page source or from this repository find nothing to match. The check is friction, not a security boundary: a script that runs the page can still unseal it.

`assets/devhub-gate.js` is the same file as BioChain-AI's `src/util/devhub-gate.js`. To change the invite, run `node scripts/seal-invite.mjs <invite URL>` and paste the printed value into `data-sealed`. Create the invite with "Expire after: Never", since Discord invites expire by default. `tests/devhub.spec.cjs` checks that no plain invite is committed and that the check reveals the right one.

## Sponsor

SHD-CCP is maintained by BioChain AI. To support it, use the **Sponsor** button on this repository (`.github/FUNDING.yml`) or on any page of the site, or go to [github.com/sponsors/BioChainAI](https://github.com/sponsors/BioChainAI). Every sponsorship is recorded in BioChain AI's hash-chained [sponsor ledger](https://github.com/BioChainAI/BioChain-AI/blob/main/sponsors/README.md), which you can check on its [public page](https://biochainai.github.io/BioChain-AI/sponsors/).

The page button is written by `tools/sponsor_button.py`, the same file as in BioChain-AI. After adding a page, run `python3 -B -I tools/sponsor_button.py` and then `python3 manual/build.py` (the manual pages get it from `manual/templates/page.html`); the **Sponsor button** workflow fails if a page lacks it. The two pinned copies (`biochain-shd-ccp-visualizer/`, `scripture-geometry-explorer/`) get it from their roots in BioChain-AI.

## Site setup

See [`docs/FIREBASE_SETUP.md`](docs/FIREBASE_SETUP.md) for the sign-in gate and Firebase configuration. The gate is a display preference, not access control: every page in this repository is public.

## Homepage development

The homepage opens with the Genesis Kernel's theoretical 3D packet preview and
offers Google sign-in or **Explore as guest**. Guest browsing opens the interactive
architecture guide and the original Digital Seed briefing without a Firebase
account. The original briefing is available below the guide as an expandable
section. Signed-in accounts still use the existing Firestore account-status check.

The public [SHD-CCP Manual](manual/) preserves the supplied architecture overview
and reserves five linked chapters for expansion. Edit its article fragments,
navigation manifest, and shared template, then regenerate the static pages with
`python3 manual/build.py` (also included in `npm run build`). See
[the chapter authoring guide](manual/chapters/README.md).

Serve the checked-in site directly; no build is needed to view it:

```sh
python3 -m http.server 8000
```

Each guide module has an id, so a link such as
`https://biochainai.github.io/SHD-CCP/#mod-ttp` opens the guide at that module
and enters guest browsing when nobody is signed in. The ids are `mod-pipeline`,
`mod-ascii`, `mod-cube`, `mod-torus`, `mod-alu`, `mod-cymatic`, `mod-ttp`,
`mod-faq` and `mod-prompts`.

The guide's JavaScript is in `assets/explainer.js`, its scoped styles are in
`assets/explainer.css`, and guest-session behavior is in `assets/site-session.js`.
The embedded visualizer also works as the standalone `genesis/` page, with source
assets in `genesis/assets/`. Tailwind CSS, Three.js, OrbitControls and KaTeX are served
from checked-in local assets. After changing utility classes or manual sources,
rebuild them:

```sh
npm ci
npm run build
```

Commit the generated `assets/tailwind.css` and `assets/vendor/` files alongside
source changes. The existing GitHub Pages workflow publishes those files directly.
Three.js remains pinned to the site's existing r128 release, with its license in
`assets/vendor/three.LICENSE`. `scripts/copy-vendor.cjs` copies both Three.js and
KaTeX (pinned in `package.json`, with its fonts and license) into `assets/vendor/`.
Optional Google Fonts and Font Awesome icons still use their existing external
hosts; Firebase also requires network access.

The guide writes formulas as LaTeX between `$…$` (inline) or `$$…$$` (display),
both in `index.html` and in strings that `assets/explainer.js` inserts later. Insert
such strings with `setMathText(id, text)`, or call `typesetMath(element)` after
setting `innerHTML`, so KaTeX renders them. If KaTeX cannot load, the same calls
show a plain Unicode version instead of raw LaTeX. Inside JavaScript strings,
double each backslash (`'$\\Delta T$'`).

Check the links in `index.html` and the Markdown files in `prompts/` with:

```sh
python3 scripts/check_links.py
```

It reports a link as broken only when the target answers 404 or the local file
or `#id` is missing; hosts it cannot reach are listed as unverified. Pass
`--offline` to check only local paths and anchors.

Run browser regression checks with:

```sh
npm ci
npx playwright install chromium
npm test
```

The tests automatically use `/usr/bin/chromium` when present; alternatively set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` or install Playwright's browser as above.
They cover the public preview, guest entry without Firebase, account states, guide
interactions, KaTeX rendering and its fallback, module links, the ecosystem links,
manual navigation, prompt loading, responsive layout, rendering fallback, and the developer-hub check. Firebase
responses are mocked in tests; live Google sign-in and Firestore authorization
must be verified separately using [the Firebase setup guide](docs/FIREBASE_SETUP.md).

The uploaded explainer's models and prompt examples are educational design
illustrations. Its preset semantic mappings are not learned encodings, the tensor
calculator uses JavaScript arithmetic rather than FP8/FP16 encoding, and packet
times estimate serialization rather than measured end-to-end latency.
