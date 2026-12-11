# The five forms · scripture assignments

| | |
| :--- | :--- |
| **Status** | `[HEURISTIC]` proposal; depends on D1 |
| **Interactive paths** | [`#/forms/signal`](../index.html#/forms/signal) · [`#/forms/address`](../index.html#/forms/address) · [`#/forms/meaning`](../index.html#/forms/meaning) · [`#/forms/memory`](../index.html#/forms/memory) · [`#/forms/carrier`](../index.html#/forms/carrier) |
| **Log** | [`LOG.md`](LOG.md) |
| **Registry** | [`form_claims.json`](../../SHD-CCP_Kernel_Ontology/00_Ontology_Core/form_claims.json) |

Each Platonic mode owns a range of Form values (five_canonical_modes.md). Scripture needs at most one Form per mode.
For each mode, the interactive path shows every value in the range, every consumer that claims that value, and the
default kernel's workbench; you can choose a value there and export the choice for this log.

These assignments assume **D1 option A (bits 60–63)**. Under another option the Form values below would sit
elsewhere and the collision lists would change.

| Mode | Range | Recommended scripture Form | Why | Collisions at 60–63 (other readings) |
| :--- | :--- | :--- | :--- | :--- |
| I Signal (tetrahedron) | 0x0–0x3 | None | Scripture has no measured quantities; token bytes travel in Carrier segments | — |
| II Address (cube) | 0x4–0x7 | **0x5**: BIBLE-VERSE-1 verse key, re-laid out | 0x4 is the spatial octree; 0x5 is unused by any five-modes kernel | Owl FORM split: a Platonic solid; genesis.js: Truncated Tetrahedron |
| III Meaning (icosahedron) | 0x8–0xB | **0x8**: the default Holographic Triplet (Q1 lemma, Q2 sense, Q3 context) | The triplet already names signifier, signified and context | Owl: HALT gate; genesis.js: Rhombicuboctahedron |
| IV Memory (dodecahedron) | 0xC–0xE | None yet | RFC 04 state codes are open; reception lives in overlays | — |
| V Carrier (octahedron) | 0xF | **0xF**, with new Kinds 5 `SCRIPTURE_REF`, 6 `SCRIPTURE_OVERLAY`, 7 `CONTEXT_RECORD` | Mode V is how new kinds of data get a namespace | Owl: LINK gate (an envelope must be opened before a Blackwell reader sees it) |

Avoid **0x9** for scripture: it is every `shdccp/2` packet and Owl's SEED gate, so it is the most heavily used value
in published data.

Collisions with Owl and genesis.js are collisions of meaning, not of streams: words are always read under their
segment's Carrier Kind, so a Blackwell reader never sees a scripture word unframed.
