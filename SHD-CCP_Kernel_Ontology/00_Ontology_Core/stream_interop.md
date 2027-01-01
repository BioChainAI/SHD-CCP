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
| 11 | ORDER_LINKS | Step order: style links that say one word's step finishes before another's starts | yes |
| 12 | BIBLE_VERSE_ADDRESS | Verse tiles | no |
| 13 | OWL_CODEX_PACKETS | Owl codex packets. Their own parity bit covers the quaternion only | no |
| 512 + Kind | *(sealed)* | the same Kind in a [sealed frame](#sealed-frames) | – |

Each Kind of words uses one of the [twelve default layouts](default_layouts.md).

## Dual parity

The envelope has two independent parity checks:

1. **Column parity (T).** It covers every segment, and any reader can check it without knowing the kind. It detects any single flipped bit, and any odd number of flips in one bit column.
2. **Row parity.** This is the even parity that Blackwell words already carry, so it costs no extra bits.

In a BLACKWELL_WORDS, SEMIOTIC_WORDS or ORDER_LINKS segment the two checks form a 2D parity grid. The row with odd parity and the set bit in the column syndrome cross at exactly one bit, so any single flipped bit is located and corrected. Two flips in one word cancel the row check but not the column check, so they are detected and refused. In segments without row parity, the column check detects damage but cannot correct it.

## Sealed frames

**Status:** the Kind bit and the frame are registered. The design has had no outside security review, so do not protect live traffic with it yet.

An envelope's parity catches accidents, not a forger, who can recompute it. A sealed frame carries one segment of up to eight words in 128 bytes, with a keyed tag. The tag also lets the receiver repair more damage.

| Lane (8 bytes each) | Holds |
| :--- | :--- |
| 0 | The header **H**, with 512 added to the Kind. Sequence is the low 16 bits of the frame number |
| 1–8 | The body, padded with zero words |
| 9 | The tag, in the place of **T** |
| 10–15 | Six repair lanes over lanes 0–9 |

- **Kind.** The top bit of the 10-bit field means "sealed". Sealed Kind 9 is 521. A reader that does not know the bit refuses the header.
- **Tag.** SipHash-2-4 with a 16-byte key, over lanes 0–8 and then the frame number shifted right by 16, as an 8-byte number. Every lane is big-endian.
- **Frame number.** 48 bits. Only the low 16 are sent. The receiver picks the number nearest the last good one, as in RFC 3711, and refuses a number it has already accepted. Each sender has its own key and never uses a number twice under it.
- **Repair lanes.** Reed–Solomon over GF(256) with polynomial 0x11D, one code per byte column. Row *i* has the coefficients 1 / (*i* ⊕ (6 + *j*)) for lane *j*.
- **Opening.** The receiver tries every set of 0 to 6 suspect lanes and accepts only a repair whose tag matches. It then clears the bit, drops the padding and rebuilds **T**, so what it hands on is an ordinary envelope.

Up to six corrupted lanes in any position are repaired. Without the tag, the same six repair lanes can guarantee only three. The tests and the measurements are in hyper-cap, [`research/plan-and-seal`](https://github.com/BioChainAI/hyper-cap/tree/main/research/plan-and-seal).

What it does not do:

- It does not hide the content. Encrypt first if that matters.
- A frame that cannot be repaired costs 14,893 attempts. Limit that search for each sender. The attempts also lower the best odds of a forgery to about 1 in 2<sup>50</sup> per frame.
- If about 32,768 frames in a row are lost, the two sides disagree on the frame number and frames are refused until the full number is sent again.
- `back` in a link counts segments. When each frame is one segment, keep an empty place (`None`) for a lost frame, or links will point to the wrong words.

## What this gives each system

- **Owl Academy / `shdccp/2`.** A stream goes in and comes out byte for byte, so Owl's own strict verifier still passes on what comes out. Owl's code never needs to know about the five modes.
- **Five-modes tiles.** They travel next to Blackwell data with no change to their layout. The header word is itself a valid Carrier tile, so a five-modes reader sees the envelope as Mode V framing.
- **Einstein Tiles.** Tiles written before D1 stay readable as `EINSTEIN1_TILES`. A reader converts one without loss by moving its sixth hex digit to the front: `69a5412304112233` becomes `169a542304112233`.
- **Relations.** A SEMIOTIC_WORDS segment can link two words of an earlier segment, such as two Einstein tiles, by position. The tiles do not change, so their hashes and signatures still hold. `Agent_Tooling/layouts.py` reads the relations out.
- **Lexicon Explorer.** The Ezekiel lexicon's `shdccp/2` chain and its `LEXICON/2` text can ship together in one envelope, as kinds 2 and 4, alongside any verse tiles in Meaning mode.

## Limits

- In an ordinary envelope, the header word has no parity of its own. Damage to a header is detected through T, or through a broken length, but is not corrected.
- In Blackwell reading, a header's Form 0xF is Owl's LINK gate. Do not feed an envelope to a Blackwell reader directly. Open it first.
- Sequence is 16 bits, so it wraps after 65,536 segments. Body length is at most 2³² − 1 bytes.

## Reference codec

`Agent_Tooling/interop.py` provides `seal`, `open_envelope`, `shdccp2_to_bytes` and `shdccp2_from_bytes`. `Agent_Tooling/tests/test_interop.py` checks the following, using the CC0 `shdccp/2` contract vectors (the golden `9841D88D8B003CEA`, and the `hello_0` frame):
- every segment kind round-trips byte for byte;
- every single-bit flip in a Blackwell segment is corrected;
- single flips elsewhere are detected;
- a double flip in one word is refused.

`Agent_Tooling/sealed_frame.py` seals and opens frames. `Agent_Tooling/tests/test_sealed_frame.py` checks it against the published SipHash vector and a frame written by hyper-cap's independent code.
