# Stage 3: Certified Standard

The official Ontology Library. Every kernel here is **`[PROVEN]`**, its bit ranges are locked, and production software may rely on it.

Files arrive here only through `certification_bot.py certify`. Never add or edit one by hand: the linter checks each layout against the SHA-256 recorded at certification. To change a certified kernel, propose a new one in the Incubator, take it through the pipeline, then run `certification_bot.py supersede OLD --by NEW`.

| Mode | Domain | Forms | Scope | Planned kernels |
| :--- | :--- | :---: | :--- | :--- |
| I Signal (tetrahedron) | [`Domain_0_Telemetry_Signals/`](Domain_0_Telemetry_Signals/) | 0–3 | Network routing, caches, exact physics | 0x0 Base Route, 0x1 Hurwitz Core / Tetrahedral Signal, 0x3 Exact Scalar |
| II Address (cube) | [`Domain_1_Geometric_Pointers/`](Domain_1_Geometric_Pointers/) | 4–7 | Shapes, lattices, boundaries | 0x4 Voxel Cube / Octree Cube Address, 0x6 Stella Octangula |
| III Meaning (icosahedron) | [`Domain_2_Codex_Semantics/`](Domain_2_Codex_Semantics/) | 8–11 | LLM embeddings, latent concepts | 0x8 Geodesic Icosahedron, 0x8 Holographic Triplet |
| IV Memory (dodecahedron) | [`Domain_3_Memory_Offload/`](Domain_3_Memory_Offload/) | 12–14 | Pump configurations, recovery | 0xC 12-Engine Parity / Dodecahedral Engine State |
| V Carrier (octahedron) | [`Domain_4_Carrier_Control/`](Domain_4_Carrier_Control/) | 15 | Escape form: framing, stream kinds, multi-word records | 0xF Octahedral Carrier |

The modes are defined in [`../00_Ontology_Core/five_canonical_modes.md`](../00_Ontology_Core/five_canonical_modes.md). Every planned kernel currently starts as an `[OPEN]` draft in `01_Incubator_Experimental`.
