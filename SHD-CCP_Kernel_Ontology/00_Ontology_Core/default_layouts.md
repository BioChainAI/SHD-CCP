# The Twelve Default Kernel Layouts

**Status:** decided by Hermes on 2026-12-28. Machine-readable copy: [`default_layouts.json`](default_layouts.json). Reference codec: [`../Agent_Tooling/layouts.py`](../Agent_Tooling/layouts.py).

Every 64-bit word in the BioChain ecosystem uses one of twelve layouts. All twelve keep the Form ID at bits 60–63 ([decision D1](../../decisions/D1-form-id-position/README.md)). A thirteenth, the legacy Einstein tile, is kept for reference only.

| # | Layout | What a word holds | Forms | Carrier Kind |
| ---: | :--- | :--- | :--- | :--- |
| 1 | Einstein tile | A routed value: cycle step, gate and a 32-bit core | 0–15 | 9 |
| 2 | Blackwell word | A biochain packet or codex word, with its own parity bit | 0–15 | 2, 3 |
| 3 | I Signal | A measured value | 0–3 | 1 |
| 4 | II Address | A cell in space | 4–7 | 1 |
| 5 | III Meaning | A concept | 8–11 | 1 |
| 6 | IV Memory | Twelve engine states | 12–14 | 1 |
| 7 | V Carrier | The header of an envelope | 15 | 1, and every envelope |
| 8 | RFC 01 tile | Form, South Halo and 52 open bits | 0–15 | none yet |
| 9 | Verse tile | A scripture address | 5 | none yet (`BIBLE_VERSE_ADDRESS`) |
| 10 | Owl codex packet | A token as a quaternion and a scaler | 0–15 | none yet |
| 11 | **Style word** | A Blackwell word with one of the 24 styles | 0–14 | 10 |
| 12 | **Style link** | A relation between two words, by position | 15 | 10 |
| 13 | *Legacy Einstein tile* | *Tiles written before 2026-12-27* | *0–15* | *8* |

Layouts 3 to 7 are the default kernels of the [five canonical modes](five_canonical_modes.md). Layouts 8 to 10 are declared by the files or programs that use them. They need a registered Kind before they can travel in an [envelope](stream_interop.md).

## How twelve layouts cover new data

The set is closed. New data does not get a new layout:

1. Pick the default layout whose fields fit. The Einstein tile, RFC 01 tile and Carrier have the most open space.
2. Register a new [Carrier Kind](carrier_kinds.json) that says how the fields are read. There are 1022 usable Kinds.
3. If one word is too small, use several. The envelope and the Carrier's Frame and Sequence fields hold them together.
4. To relate two words, add a style link. The words themselves do not change.

Changing this list needs a recorded decision, as D1 did.

## Kind 10: `SEMIOTIC_WORDS`

Kind 10 carries relations. Its 24 styles are listed by number in `default_layouts.json` and defined on the [Geometric Semiotics page](https://biochainai.github.io/Ebayednoob/Pages/Geometric%20Semiotics/). Both of its layouts are Blackwell words with even parity at bit 59, so any single flipped bit in a Kind 10 segment can be repaired. Both keep the style in the same place:

| Bits | Field | Values |
| :--- | :--- | :--- |
| 19–23 | `style` | 1–24 for D1–D24. 25–31 are refused |
| 18 | `on` | 1 when there is a style, otherwise 0 |
| 8–17 | `amount` | 0–1000, in tenths of a percent. 0 means not stated. 1001–1023 are refused |

**The Form tells the two apart.** Inside Kind 10, Form 15 is a style link and every other Form is a style word. No other rule is needed, because every word in the segment is one or the other.

### Layout 11, style word

| Bits | 60–63 | 59 | 56–58 | 24–55 | 8–23 | 3–7 | 0–2 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Field | Form, 0–14 | parity | spin | core | style | freq | amp |

- The core holds the thing being talked about. Text uses Form 9, as in a biochain packet.
- A word with a style points to the next word, which must also be a style word. A word with no style (style, `on` and amount all 0) ends the statement.

### Layout 12, style link

| Bits | 60–63 | 59 | 56–58 | 40–55 | 24–39 | 8–23 | 0–7 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Field | Form, 15 | parity | reserved, 0 | from | to | style | back |

- `back` picks the segment: 0 is the link's own segment, 1 is the one before it, up to 255.
- `from` and `to` are word positions in that segment's body, starting at 0.
- The segment must hold words (Kinds 1, 3, 8, 9 or 10). Kinds 2 and 4 hold bytes and cannot be linked into.
- A link always has a style.

The style word can only relate Blackwell words that sit next to each other. The link relates words of any layout, in any order, without touching them, so signed or hashed words keep their hashes. It is Form 15 because that Form is already the escape to an outside table in `SHDCCP-EINSTEIN-2` and the LINK gate in Owl Academy's reading.

A link names positions, not contents. If segments are reordered or words are inserted, the links must be written again.

### Examples

| Words | Meaning |
| :--- | :--- |
| `9889CE71261658AA` | A style word: "rain" CAUSES the next word, 60% |
| `F000000001165801` | A style link: word 0 CAUSES word 1 in the segment before, 60% |

## Layout 13: the legacy Einstein tile

This is `SHDCCP-EINSTEIN-1`, with the Form ID at bits 40–43. The Fifteen Lemmas monograph prints it. Nothing writes it any more. Kind 8 stays registered so that a stored tile is never misread, and `upgrade` in SHD-CCP-core converts one to layout 1 without loss.
