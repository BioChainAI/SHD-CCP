# SHD-CCP LLM system prompts

Markdown system prompts that teach a large language model the SHD-CCP model used by the [interactive guide](https://biochainai.github.io/SHD-CCP/#mod-prompts). Module 08 of the guide loads this folder live, so a prompt edited here shows up there as soon as it reaches `main`.

| File | Use it for |
| :--- | :--- |
| [`01_shd_ccp_core_bootloader.md`](01_shd_ccp_core_bootloader.md) | The 64-bit word as a 4 × 4 × 4 voxel cube, the four 16-bit slabs, XOR/POPCNT similarity |
| [`02_pseudo_fpga_form_modes.md`](02_pseudo_fpga_form_modes.md) | Form ID modes (Toroidal, TTP Mode A/B, Cymatic) and how they differ from RFC 01 and the Kernel Ontology |
| [`03_toroidal_markov_pump.md`](03_toroidal_markov_pump.md) | The torus projection, the angles Θ and Φ, and the Torsional Markov Pump |
| [`04_cymatic_cascade_tqf.md`](04_cymatic_cascade_tqf.md) | The three-agent cascade, ΔT, and RFC 02's exact TQF collinearity test |
| [`05_master_shd_ccp_protocol_bundle.md`](05_master_shd_ccp_protocol_bundle.md) | Everything above plus LPF framing and Falcon sizes, in one prompt |

## How to use them

1. **One prompt:** paste `05_master_shd_ccp_protocol_bundle.md` as the system prompt (or as the first message, in chat apps that have no system prompt field).
2. **Focused session:** paste `01` first, then whichever of `02`–`04` matches the topic. Each file stands alone, but `01` sets up the shared vocabulary.
3. **API:** send the file's text as the system prompt. For example, with the Anthropic Messages API and `MODEL` set to the model you use:

   ```sh
   curl https://api.anthropic.com/v1/messages \
     -H "x-api-key: $ANTHROPIC_API_KEY" -H "anthropic-version: 2023-06-01" -H "content-type: application/json" \
     -d "$(jq -n --arg model "$MODEL" --rawfile system prompts/05_master_shd_ccp_protocol_bundle.md \
           '{model: $model, max_tokens: 2048, system: $system,
             messages: [{role: "user", content: "How do cat and dog differ in the 64-bit register?"}]}')"
   ```

4. **Copy from the guide:** open [Module 08](https://biochainai.github.io/SHD-CCP/#mod-prompts), pick a file, and use **Copy Raw Prompt**.

Every prompt asks the model to tag its claims as **[SPEC]** (written in an RFC), **[MODEL]** (the guide's teaching model), **[PAPER]** or **[PROPOSAL]**. The guide's layouts are illustrations; draft [RFC 01](../Geometric_Engine/ecosystem/SHD-CCP/geometric-engine-spec/rfcs/01_einstein_tile_64bit.md) is the source of truth for the 64-bit tile, and it pins only the South Halo (bits 56–63) and the Form ID (bits 36–39) so far.

## How the guide loads this folder

Module 08 lists the `.md` files in this folder through the GitHub Contents API (`https://api.github.com/repos/BioChainAI/SHD-CCP/contents/prompts`) and downloads the selected file from `raw.githubusercontent.com`. If the API is unavailable (for example, the unauthenticated limit of 60 requests an hour is used up), the guide reads [`index.json`](index.json) from the site itself instead. This README is not listed as a prompt.

## Adding or renaming a prompt

1. Add the `.md` file here, with the same header block as the others.
2. Add an entry for it to [`index.json`](index.json): `name`, `download_url` (the file name) and `html_url` (its GitHub page).
3. Run `npm test`. A test fails if `index.json` and the folder disagree.
