# The Five Canonical Modes

**Status:** proposal, version 0.2.0 of `base_64bit_tile.json`. The mode table is a `[DEFINED]` convention. The five default kernels are `[HEURISTIC]` and go through the normal pipeline (Incubator → Validation Matrix → Certified Standard) like any other kernel.

## Summary

Every SHD-CCP 64-bit word belongs to exactly one of five **modes**, one for each Platonic solid. A word's mode is fixed by its 4-bit Form ID, so a decoder knows what kind of thing it holds before it knows the exact layout. Each mode is one Ontological Domain, and each has one **default kernel**: the layout every conformant system must be able to read for that mode.

| Mode | Solid (V, E, F) | Dual | Domain | Forms | Default kernel | What a word in this mode is |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **I Signal** | Tetrahedron (4, 6, 4) | itself | Telemetry_Signals | 0x0–0x3 | 0x1 Tetrahedral Signal | A measured value or quantum state |
| **II Address** | Cube (8, 12, 6) | Octahedron | Geometric_Pointers | 0x4–0x7 | 0x4 Octree Cube Address | A place: a cell in a lattice or shape |
| **III Meaning** | Icosahedron (12, 30, 20) | Dodecahedron | Codex_Semantics | 0x8–0xB | 0x8 Holographic Triplet Concept Vector | A concept: signifier, signified, context |
| **IV Memory** | Dodecahedron (20, 30, 12) | Icosahedron | Memory_Offload | 0xC–0xE | 0xC Dodecahedral Engine State | Stored state of the twelve memory engines |
| **V Carrier** | Octahedron (6, 12, 8) | Cube | Carrier_Control | 0xF | 0xF Octahedral Carrier | Cargo for a namespace with no Form of its own |

Decoding the mode takes one comparison and one shift:

```text
mode = (form == 0xF) ? 5 : (form >> 2) + 1
```

## Why these five, and why this order

The five default kernels are layouts 3 to 7 of the [twelve default layouts](default_layouts.md) used across the ecosystem.

The five solids are the only convex regular polyhedra, so the set is closed: there is no sixth mode to add later. New kinds of data become new kernels inside a mode, or new kinds inside Mode V.

The assignment follows the duality of the solids. Dual solids swap vertices and faces, and the modes are paired the same way:

- **Address ↔ Carrier (cube ↔ octahedron).** One names a place, the other moves data between places. The cube is the only Platonic solid that tiles space, which is why it holds the lattice address. Halving a cube gives 8 cubes, which is the octree in its default kernel.
- **Meaning ↔ Memory (icosahedron ↔ dodecahedron).** One says what a thing means, the other keeps it. The icosahedron already names the Codex domain in the registry (`kernel_0x8_geodesic_icosahedron.json`). The dodecahedron has 12 pentagonal faces, and 12 × 5 = 60 is exactly the payload width, one 5-bit state per engine.
- **Signal (tetrahedron, self-dual).** A measurement is its own reading. The 24 Hurwitz unit quaternions form the binary tetrahedral group 2T, so the tetrahedron is the natural owner of the Hurwitz layout in the default Signal kernel.

As a mnemonic only, the classical elements line up: Signal is fire, Address is earth, Carrier is air, Meaning is water, and Memory is the aether that holds the rest. This has no normative weight.

The four existing domains keep their Form ranges except Memory, which gives up 0xF. That costs nothing today: no kernel uses 0xF, and the only Memory kernel is at 0xC.

## The default kernels

Each file is in `01_Incubator_Experimental/` and passes `ontology_linter.py`. Bit 0 is the least significant bit, and bits 60–63 are the Form ID header in all five.

### I Signal: `0x1` Tetrahedral Signal

| Bits | Field | Type |
| :--- | :--- | :--- |
| 45–59 | A_w | int15 |
| 30–44 | B_i | int15 |
| 15–29 | C_j | int15 |
| 0–14 | D_k | int15 |

One Hurwitz quaternion stored doubled, 2q = (a, b, c, d). The four values must be all even (a Lipschitz point) or all odd (a half-integer point). Any other word is invalid. The four fields are the tetrahedron's four vertices.

### II Address: `0x4` Octree Cube Address

| Bits | Field | Type |
| :--- | :--- | :--- |
| 54–59 | Octree_Level | uint6 |
| 36–53 | Z | uint18 |
| 18–35 | Y | uint18 |
| 0–17 | X | uint18 |

At level L only the top L bits of each coordinate count, and the rest must be zero. Level 0 is the whole space and level 18 is a unit voxel. Levels 19–63 are reserved.

### III Meaning: `0x8` Holographic Triplet Concept Vector

The existing kernel in `02_Validation_Matrix/kernels/`, already `[COMPUTED]`. It is adopted unchanged as the default, so this proposal does not reset its progress: Q1_Signifier (0–15), Q2_Signified (16–31), Q3_Context (32–47), ECC_Metric_Tensor (48–59).

### IV Memory: `0xC` Dodecahedral Engine State

Twelve uint5 fields, Face_01_State at bits 0–4 through Face_12_State at bits 55–59, one per RFC 04 memory engine. The meaning of the 32 state codes and the parity groups are still open in RFC 04.

### V Carrier: `0xF` Octahedral Carrier

| Bits | Field | Type |
| :--- | :--- | :--- |
| 58–59 | Frame | uint2 (0 single, 1 first, 2 middle, 3 last) |
| 48–57 | Kind | uint10 |
| 32–47 | Sequence | uint16 |
| 0–31 | Carried_Payload | uint32 |

Form 0xF is the escape hatch. All 16 Form values are already claimed by some consumer (see the layout census in Ebayednoob, `Pages/Hyperbolic Lexicon/proposals/SHD-CCP-RFC01-layout-census.md`). A new kind of data, such as the Lexicon's `LVOCAB/1` records or a scripture verse codec, gets a Kind number in a registry kept above the word, instead of a Form ID. Frame and Sequence let one record span several words.

## Reference codec

`Agent_Tooling/modes.py` gives `mode_of_form`, `read_form`, `pack` and `unpack` (driven by each kernel's `Bit_Allocation`), plus the Hurwitz parity and octree level checks. `Agent_Tooling/tests/test_modes.py` checks that the modes partition Forms 0–15, that the duals pair up and satisfy V − E + F = 2, that the shift rule matches the table, and that every default kernel round-trips.

## Open questions

Questions 2, 3 and 5 are about sharing streams between readings. [`stream_interop.md`](stream_interop.md) proposes the dual-parity Carrier envelope for that.

1. **Where the Form ID nibble sits. Settled.** Decision [D1](../../decisions/D1-form-id-position/README.md) (2026-12-12) puts it at 60–63, where the default kernels already have it. RFC 01 0.2.0 and SHD-CCP-core's `SHDCCP-EINSTEIN-2` have moved to match; the legacy `SHDCCP-EINSTEIN-1` tiles (40–43) are Carrier Kind 8, kept for reference.
2. **RFC 07 `shdccp/2` packets** put form = 9 in bits 60–63, which reads as Mode III. RFC 07 §14 already says a stream packet is not a tile. This proposal treats a `shdccp/2` stream as Mode V at the stream level: the stream's kind tells the reader not to apply the tile modes to its words.
3. **Owl Academy** (`BIOMESH_SYSTEM.md`, "FORM split") reads the same nibble another way: bit 3 clear is geometry (0 point, 1–5 the five Platonic solids, 6 hypercube, 7 E8) and bit 3 set is a gate (8 HALT, 9 SEED, 10 ROT, 11 XFOLD, 12 MIRROR, 13 SPLIT, 14 MERGE, 15 LINK). There a Form value names one solid as a shape to draw. Here a solid names a whole mode, a range of Forms. The two readings cannot share a stream, so Owl's Mind's Eye words should be declared by stream kind, like `shdccp/2`, and the claim recorded with the other consumer claims.
4. **RFC 04 geometry.** RFC 04 places the twelve engines on a cuboctahedral shell. The face centres of a dodecahedron form an icosahedron, not a cuboctahedron, so Mode IV agrees with RFC 04 on the count of twelve but not yet on the shape.
5. **Owl Academy's Lexicon Explorer** (`Library/Experimental_Systems/Lexicon_Explorer/`, the Ezekiel 1:1–9 lexicon) grows its entries as a `shdccp/2` chain of form 9 crystal packets, with verse citations as addresses (43.3.16 is John 3:16) in the draft `LEXICON/2` format. This is the concrete case for open question 2: under this proposal such a stream is Mode V by stream kind, and `LEXICON/2` would be the first entry in the Carrier Kind registry. The verse content itself belongs to Mode III Meaning.
