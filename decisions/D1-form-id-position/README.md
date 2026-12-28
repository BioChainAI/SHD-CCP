# D1 · Where the Form ID nibble sits

| | |
| :--- | :--- |
| **Status** | `[DECIDED]` 2026-12-12 by Hermes: **A, bits 60–63** |
| **Blocks** | Nothing. The migration below was carried out on 2026-12-27 |
| **Recommended** | Bits 60–63, with the verse reference moved to Mode II Address (Form 0x5) |
| **Interactive path** | [`/decisions/#/decisions/D1`](../index.html#/decisions/D1) |
| **Log** | [`LOG.md`](LOG.md) |
| **Registry** | [`form_claims.json`](../../SHD-CCP_Kernel_Ontology/00_Ontology_Core/form_claims.json) |

## Decision

On 2026-12-12 Hermes chose **option A: the Form ID sits at bits 60–63**, the recommended option. It matches
the Kernel Ontology header, the five modes and every working `shdccp/2` codec. Method step 7 is this record;
step 6 (prototyping) becomes the first step of the migration below, run under option A only.

## The question

Every reader has to find the 4-bit Form ID before it knows the rest of the layout. Four specs put it in three
places, and the same word reads as a different Form under each:

| Option | Who puts the Form there today |
| :--- | :--- |
| **A · bits 60–63** | Kernel Ontology header and the five modes; the Blackwell block used by every working `shdccp/2` codec (Owl Academy, BioChain-AI, Ebayednoob); `genesis.js` |
| **B · bits 40–43** | `SHDCCP-EINSTEIN-1` (SHD-CCP-core's five codecs), Geometric-Labs `tile_codec.py`, Ebayednoob `orbital_core.js`, the BIBLE-VERSE-1 draft |
| **C · bits 36–39** | RFC 01 (draft, "layout NOT frozen") and its six bindings; Owl `text_to_codex.py` |

Bits 44–47 (the explainer's Z-slabs) are a teaching page and are not an option.

## Methodology

The decision should be made by a procedure that a reviewer can rerun, not by taste. Seven steps, in order; each
step's output is logged in [`LOG.md`](LOG.md).

1. **Freeze the census.** Record every layout and every Form claim with its source and commit
   (`form_claims.json`). A claim nobody can point to in code or a spec is not counted. *Done in this PR, from the
   Hyperbolic Lexicon's census plus SHD-CCP-core and the five-modes registry.*
2. **Apply the hard constraints.** An option is out if it fails any of these:
   - H1: the Form is readable before the layout is known (all three pass: each is a fixed position);
   - H2: no signed, published record becomes unverifiable (all three pass, because the dual-parity envelope carries
     every existing stream byte for byte under its own Carrier Kind; see `stream_interop.md`);
   - H3: the five default kernels can be laid out around it (all three pass; B and C would need the kernels
     re-laid out).
3. **Measure reach.** Count, per option, the layouts that already agree, the codecs and specs that would have to
   change, and the golden vectors that would have to be regenerated. Count published data separately from code:
   data is signed and cannot be edited, code can.
4. **Measure collisions.** For each option, list the fields of every other layout that the nibble would overlap
   (computed from `form_claims.json` on the interactive path). Overlap is not fatal, because streams are read by
   Kind, but it is where a mis-routed word will be silently misread.
5. **Run the reference words.** Read a fixed set of words from each family under each option. This step cannot pick
   a winner (each family reads correctly at its own position, by construction). Its job is to show the cost of a
   wrong reader: a foreign word still reads *some* Form, and 1 time in 16 it reads a plausible one.
6. **Prototype the two leading options.** Re-lay out the five default kernels and BIBLE-VERSE-1 under each, rerun
   `Agent_Tooling/tests`, the five-modes Playwright tests and SHD-CCP-core's vectors, and record what broke.
7. **Write the decision record.** Name the option, the owner, the evidence, the migration plan, and what would make
   the project revisit it. RFC 01 is then frozen or amended to match, and the losing layouts become named profiles
   (Carrier Kinds), not errors.

## Evidence so far

### Reach (step 3)

| | A · 60–63 | B · 40–43 | C · 36–39 |
| :--- | :--- | :--- | :--- |
| Layouts that agree | 3: five modes, Blackwell, genesis.js | 1: EINSTEIN-1 (also used by orbital packTile, Geometric-Labs) | 2: RFC 01, Owl text_to_codex |
| Working codecs that agree | Owl `biomesh.js`, BioChain-AI `biomesh.js` and `shdccp_kernel.py`, Ebayednoob `biochain_v1.js` and `lattice_seed_v1.js`, five-modes `codec.js` and `modes.py` | SHD-CCP-core C, Python, Rust, C#, TypeScript; Geometric-Labs `tile_codec.py`; Ebayednoob `orbital_core.js` | RFC 01's six draft bindings; Owl `text_to_codex.py` |
| Published, signed data that agrees | Owl and BioChain-AI biochains (`shdccp/2`, form 9 in every packet) | None found in the census | None found in the census |
| Default kernels to re-lay out | 0 | 5 | 5 |
| BIBLE-VERSE-1 | Re-laid out (moves to Address mode) | Unchanged | Re-laid out |

"None found" is a census reading, not a proof of absence. It should be confirmed with the owners of SHD-CCP-core
and Geometric-Labs before the decision is final.

### Collisions (step 4)

| Option | Fields it overlaps in other layouts |
| :--- | :--- |
| A · 60–63 | EINSTEIN-1 `wheel_unit` (58–60) and `cycle_step` (61–63), i.e. half of its South Halo; RFC 01 South Halo (56–63); Owl text_to_codex FP16 scaler (48–63) |
| B · 40–43 | Five-modes payload (every default kernel); Blackwell `quat32` (24–55); genesis.js `CO` (16–47); RFC 01 payload; text_to_codex `spin` and `freq` |
| C · 36–39 | Five-modes payload; Blackwell `quat32`; genesis.js `CO`; EINSTEIN-1 `stream_slot` (36–39) |

### Reference words (step 5)

| Family (home position) | Read correctly under A | under B | under C |
| :--- | ---: | ---: | ---: |
| Blackwell / `shdccp/2` packets, golden `9841D88D8B003CEA` and the envelope test's four others (60–63) | 5/5 | 0/5 | 1/5 by chance |
| Five-modes kernel vectors (60–63) | 5/5 | 0/5 | 0/5 |
| Carrier envelope headers (60–63) | 4/4 | 0/4 | 0/4 |
| EINSTEIN-1 golden `69a5412304112233` (40–43) | 0/1 | 1/1 | 0/1 |
| BIBLE-VERSE-1 §8 examples (40–43) | 0/8 | 8/8 | 0/8 |

The "1/5 by chance" is the point of this step: `9036B17BB9000B06` reads Form 9 at bits 36–39 by coincidence, so
a reader using the wrong position would accept it silently. Streams must therefore always declare their Kind.

## Recommendation

**A · bits 60–63.** It is the only option that agrees with data already published and signed, it needs no change
to any working `shdccp/2` codec or to the five default kernels, and it puts the Form in the first hex digit of
every word, where a person reading a dump sees it. Its cost is real: EINSTEIN-1 and BIBLE-VERSE-1 lose their South
Halo semantics in bits 60–63 and must be re-laid out, and SHD-CCP-core's five codecs keep working only as a named
profile.

Migration (plan of record; status in "Migration record" below):
1. Register EINSTEIN-1 as a Carrier Kind (`EINSTEIN1_TILES`), so existing tiles stay readable inside an envelope.
2. Re-lay out BIBLE-VERSE-1 as an Address-mode kernel at Form 0x5 (verse key) with readings in Meaning mode.
3. Amend RFC 01 to 60–63 and regenerate its bindings' golden vectors.
4. Keep `form_claims.json` current; a new claim needs a line there before a kernel is proposed.

What would change this recommendation: evidence that EINSTEIN-1 or RFC 01 tiles are already stored and signed in
quantity, or a requirement that the top byte be a South Halo pre-filter in every layout.

## Migration record (2026-12-27)

The sections above are the evidence as it stood on the day of the decision. This is what was done afterwards.

| Step | Done | Where |
| :--- | :--- | :--- |
| 1. Old layout as a Carrier Kind | Kind 8, `EINSTEIN1_TILES`. Kinds 5–7 were already proposed for scripture, so they are held. | `carrier_kinds.json`, `stream_interop.md`, five-modes `codec.js`, `test_interop.py` |
| 1b. New layout | `SHDCCP-EINSTEIN-2`, Kind 9 `EINSTEIN2_TILES`: the Form moves to 60–63, and the fields that were above it move down four bits in the same order and width | SHD-CCP-core `spec/shdccp_einstein_v2.json` and its five codecs; Geometric-Labs, Kernel-Registry, PolyShard-Agent, Polycentric-Orchestrator, BioChain-AI ledgers, Ebayednoob `orbital_core.js` |
| 2. Verse tile | Already at 60–63: the pilot's `BIBLE_VERSE_ADDRESS` tiles use Form 0x5 there | Ebayednoob `Pages/Abrahamic Cube/scripture/` |
| 3. RFC 01 | 0.2.0: Form ID 60–63, South Halo 52–59, payload 0–51; vectors regenerated | `Geometric_Engine/ecosystem/`, six bindings |
| 3b. Owl `text_to_codex` | Form 60–63, the fields above it moved down four bits | Owl-Academy `Ontological_Codex/` |
| 4. Claims | New layouts and claims added; the old ones marked superseded | `form_claims.json` |

What it cost: the South Halo is no longer the top byte. A halo filter reads `(word >> 52) & 0xFF`, and `word >> 52`
gives the Form and the halo together. `SHDCCP-EINSTEIN-2` uses all 64 bits, so it has no room for the parity bit that
Blackwell words keep at bit 59.

**Update, 2026-12-28.** The [twelve default layouts](../../SHD-CCP_Kernel_Ontology/00_Ontology_Core/default_layouts.md) are now fixed, and `EINSTEIN1_TILES` is the legacy layout, kept for reference only.

What it did not settle: a Form *value* still means different things in the five modes, in `SHDCCP-EINSTEIN-2` and in
Owl's FORM split. The position is common, the meaning comes from the declared Kind.
