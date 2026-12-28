# RFC 01: 64-bit Einstein Tile

| | |
| :--- | :--- |
| **Status** | Draft: layout NOT frozen |
| **Spec version** | 0.2.0 (Form ID at bits 60–63) |
| **Vectors** | `einstein_tiles_forms_0_15` (draft) |
| **Reference** | `SHD-CCP/geometric-engine` `tile_codec.py` |

Key words MUST, SHOULD and MAY follow RFC 2119.

## Scope

The 64-bit wire word that every SHD-CCP system speaks: the South Halo, the Gate Byte and Forms 0–15 (monograph §6.1).

## Pinned fields

So far only these fields have a fixed position. Bit 0 is the least significant bit.

| Bits | Field | Width | Notes |
| :--- | :--- | ---: | :--- |
| 60–63 | **Form ID** | 4 | Master routing switch, Forms 0–15; the first hex digit of the word |
| 52–59 | **South Halo** | 8 | `(tile >> 52) & 0xFF` is the L1 pre-filter; `tile >> 52` gives Form ID and South Halo together |
| 0–51 | payload | 52 | Opaque until the per-Form layouts below are specified |

Conforming decoders MUST extract `form_id = tile >> 60` and `south_halo = (tile >> 52) & 0xFF` (unsigned), and MUST treat `tile & 0x000F_FFFF_FFFF_FFFF` as the payload.

### Change from 0.1.0

Version 0.1.0 put the Form ID at bits 36–39 and the South Halo at 56–63. Decision [D1](../../../../../decisions/D1-form-id-position/README.md) (2026-12-12) fixed the Form ID at bits 60–63, where the Kernel Ontology header, the five canonical modes and the `shdccp/2` packet already have it. No field changed its width, and payload bits 0–35 did not move. A 0.1.0 tile converts without loss: take the Form out of bits 36–39, move the bits above it down by four, and put the Form at the top. In hex, the seventh digit moves to the front. No 0.1.0 tile was found in published data, so 0.1.0 has no Carrier Kind.

### The per-field profile

[`SHDCCP-EINSTEIN-2`](https://github.com/BioChainAI/SHD-CCP-core/blob/main/spec/shdccp_einstein_v2.json) names the fields of the payload and the South Halo, and agrees with this RFC on every pinned bit: South Halo = `cycle_step` (57–59), `wheel_unit` (54–56), `structure` (52–53); payload = `gate` (44–51), `step_index` (40–43), `stream_slot` (36–39), `scale` (32–35), `core` (0–31). It is Carrier Kind 9, `EINSTEIN2_TILES`. This RFC does not yet make those names normative. Both are among the [twelve default layouts](../../../../../SHD-CCP_Kernel_Ontology/00_Ontology_Core/default_layouts.md): this tile is number 8 and `SHDCCP-EINSTEIN-2` is number 1.

> **Informative note.** The `shdccp/2` stream packet is not an RFC 01 tile. It is also a 64-bit word with a form value (always 9) at bits 63..60, but its other fields differ: it has a hash of its chunk at bits 55..24, and an RFC 01 decoder reads the rest of it as something else. A stream must declare which word it carries. It is specified by RFC 07, which lives in [BioChainAI/SHD-CCP-core](https://github.com/BioChainAI/SHD-CCP-core/blob/main/rfcs/07_shdccp2_contract.md) (CC0-1.0); [RFC 07 section 14](https://github.com/BioChainAI/SHD-CCP-core/blob/main/rfcs/07_shdccp2_contract.md#14-identifiers-that-cannot-be-read-as-one-another-non-normative) compares the two words. This note changes nothing in this RFC.

## Open items before this RFC can become normative

- [ ] Semantics of the **Gate Byte** (`SHDCCP-EINSTEIN-2` puts it at bits 44–51)
- [ ] Per-Form field structures for Forms 0–15. Known so far: Forms 0–2 standard scaling, Form 3 high-precision lossless correction, Form 5 geometric pointer / codex amplification.
- [ ] Form 1 prime certification against the static 2,017-byte prime bitmap
- [ ] Replace `payload` in the vectors with the decoded per-Form fields

Changing a pinned field after this RFC becomes normative requires a major spec version.
