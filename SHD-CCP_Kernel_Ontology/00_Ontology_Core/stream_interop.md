# Stream Interop: the Dual-Parity Carrier Envelope

**Status:** proposal, with a reference codec and tests. Companion to [`five_canonical_modes.md`](five_canonical_modes.md).

## The problem

Four readings of a 64-bit word are in use, and the same word means different things under each:

| Reading | Where | Form nibble | Per-word check |
| :--- | :--- | :--- | :--- |
| Five canonical modes | this registry | 0x0–0xF → five modes | none (all 60 bits are payload) |
| `shdccp/2` (RFC 07) | Owl Academy, BioChain-AI, Lexicon Explorer | always 9 (crystal) | even parity over all 64 bits (bit 59) |
| Owl FORM split | Owl Mind's Eye, codex packets | 0–7 geometry (1–5 the solids), 8–15 gates | even parity, same as `shdccp/2` |
| `SHDCCP-EINSTEIN-2` | SHD-CCP-core, Geometric-Labs, Kernel-Registry, PolyShard-Agent, Polycentric-Orchestrator, Ebayednoob | 16 Forms of its own (0x1 Hurwitz core, 0x2 prime triplet, …) | none (all 64 bits are fields) |

All four put the Form nibble at bits 60–63 since decision [D1](../../decisions/D1-form-id-position/README.md), so every reader finds it in the same place. The value still means something different under each reading, which is why the stream has to declare one.

Words can't be told apart one at a time:
- A single bit of word-level parity would be the only spare signal, but flipping one bit would turn one family into the other.
- A strict `shdccp/2` verifier recomputes every packet from its chunk, so no foreign word can be inserted into a `shdccp/2` stream.

So the streams have to be shared side by side, not mixed word by word.

## The envelope

An envelope is a sequence of segments. Each segment keeps one native stream exactly as it is, and is laid out as:

```text
H  B_1 … B_n  T
```

- **H** is a Mode V Octahedral Carrier tile (Form 0xF):
  - Frame = 1 (first)
  - Kind = the reading of this segment
  - Sequence = the segment number
  - Carried_Payload = the body length in bytes
- **B** is the native content: 8 bytes per word, big-endian, with the last word zero-padded.
- **T** is the longitudinal parity, H ⊕ B_1 ⊕ … ⊕ B_n.

Kinds are registered in [`carrier_kinds.json`](carrier_kinds.json):

| Kind | Name | Body | Row parity |
| :--- | :--- | :--- | :--- |
| 1 | FIVE_MODES_TILES | 64-bit tiles, read with the mode table | no |
| 2 | SHDCCP2_STREAM | an RFC 07 framed stream as binary, re-hexed in canonical case on the way out | no |
| 3 | BLACKWELL_WORDS | Blackwell words, each with even parity | yes |
| 4 | LEXICON2_TEXT | Owl Academy `LEXICON/2` text, UTF-8 | no |
| 5–7 | *(held)* | proposed scripture Kinds, see [`decisions/forms`](../../decisions/forms/README.md); not registered | – |
| 8 | EINSTEIN1_TILES | `SHDCCP-EINSTEIN-1` tiles, Form ID at bits 40–43. The legacy layout: kept for reference, never written | no |
| 9 | EINSTEIN2_TILES | `SHDCCP-EINSTEIN-2` tiles, Form ID at bits 60–63 | no |
| 10 | SEMIOTIC_WORDS | Relations in the 24 styles: style words, and style links between words of any segment | yes |

Each Kind of words uses one of the [twelve default layouts](default_layouts.md).

## Dual parity

The envelope has two independent parity checks:

1. **Column parity (T).** It covers every segment, and any reader can check it without knowing the kind. It detects any single flipped bit, and any odd number of flips in one bit column.
2. **Row parity.** This is the even parity that Blackwell words already carry, so it costs no extra bits.

In a BLACKWELL_WORDS or SEMIOTIC_WORDS segment the two checks form a 2D parity grid. The row with odd parity and the set bit in the column syndrome cross at exactly one bit, so any single flipped bit is located and corrected. Two flips in one word cancel the row check but not the column check, so they are detected and refused. In segments without row parity, the column check detects damage but cannot correct it.

## What this gives each system

- **Owl Academy / `shdccp/2`.** A stream goes in and comes out byte for byte, so Owl's own strict verifier still passes on what comes out. Owl's code never needs to know about the five modes.
- **Five-modes tiles.** They travel next to Blackwell data with no change to their layout. The header word is itself a valid Carrier tile, so a five-modes reader sees the envelope as Mode V framing.
- **Einstein Tiles.** Tiles written before D1 stay readable as `EINSTEIN1_TILES`. A reader converts one without loss by moving its sixth hex digit to the front: `69a5412304112233` becomes `169a542304112233`.
- **Relations.** A SEMIOTIC_WORDS segment can link two words of an earlier segment, such as two Einstein tiles, by position. The tiles do not change, so their hashes and signatures still hold. `Agent_Tooling/layouts.py` reads the relations out.
- **Lexicon Explorer.** The Ezekiel lexicon's `shdccp/2` chain and its `LEXICON/2` text can ship together in one envelope, as kinds 2 and 4, alongside any verse tiles in Meaning mode.

## Limits

- The header word has no parity of its own. Damage to a header is detected through T, or through a broken length, but is not corrected.
- In Blackwell reading, a header's Form 0xF is Owl's LINK gate. Do not feed an envelope to a Blackwell reader directly. Open it first.
- Sequence is 16 bits, so it wraps after 65,536 segments. Body length is at most 2³² − 1 bytes.

## Reference codec

`Agent_Tooling/interop.py` provides `seal`, `open_envelope`, `shdccp2_to_bytes` and `shdccp2_from_bytes`. `Agent_Tooling/tests/test_interop.py` checks the following, using the CC0 `shdccp/2` contract vectors (the golden `9841D88D8B003CEA`, and the `hello_0` frame):
- every segment kind round-trips byte for byte;
- every single-bit flip in a Blackwell segment is corrected;
- single flips elsewhere are detected;
- a double flip in one word is refused.
