# D2 · Whether to use share-alike data

| | |
| :--- | :--- |
| **Status** | `[DECIDED]` 2026-12-12 by Hermes: **A, separate chains for CC BY-SA sources** |
| **Blocks** | The choice of morphology and sense sources for Phase 1 and Phase 3 |
| **Recommended** | A: accept CC BY-SA sources, each in its own chain |
| **Interactive path** | [`/decisions/#/decisions/D2`](../index.html#/decisions/D2) |
| **Log** | [`LOG.md`](LOG.md) |

## Decision

On 2026-12-12 Hermes chose the recommended option, **A: accept CC BY-SA sources, each in its own chain**.

## The question

Some of the best open linguistic data for the Bible is licensed share-alike (CC BY-SA): anything built from it must
carry the same licence. Others are CC BY or public domain, and a few are non-commercial. The project has to decide
how share-alike data may enter the biochains.

| Source | Licence as stated by the source | Used for |
| :--- | :--- | :--- |
| Westminster Leningrad Codex text | Public domain | Hebrew witness |
| OSHB lemmas and morphology | CC BY 4.0 | Hebrew morphology |
| MACULA Greek and Hebrew | CC BY 4.0 (top level; UBS MARBLE domains used with permission) | Greek and Hebrew syntax and morphology |
| STEPBible TAHOT and TAGNT | CC BY 4.0 (check per file) | Tagged texts, both testaments |
| MorphGNT (SBLGNT morphology) | CC BY-SA | Greek morphology |
| Semantic Dictionary of Biblical Hebrew (UBS open extract) | CC BY-SA 4.0 | Hebrew senses |
| ETCBC BHSA | CC BY-NC 4.0 | Hebrew syntax (not share-alike, but restricted) |

These are the licences each source states on its own pages. They should be confirmed per file before ingesting.

## Options

| Option | What it means | Consequence |
| :--- | :--- | :--- |
| **A · Separate chains** | CC BY-SA data enters only chains of its own, marked with their licence. Everything else stays CC BY. | Full data coverage; a reader can always tell which chains carry obligations. The licence gate enforces it. |
| **B · CC BY and public domain only** | Exclude MorphGNT and SDBH. Use MACULA and STEPBible instead. | Simplest licensing; loses the open Hebrew sense inventory, so Meaning words for Hebrew have no open signified source. |
| **C · Share-alike everywhere** | Release the whole system under CC BY-SA. | Simplest to reason about; every downstream user inherits the obligation, including code-adjacent data. |

## Recommendation

**A.** The plan's design already keeps every licence in its own record and refuses unlisted ones at ingestion, so A
costs almost nothing and keeps SDBH available for Hebrew senses. B is the fallback if keeping chains apart proves
error-prone. BHSA stays out under every option until its non-commercial terms are cleared.

What would change it: legal advice that a Merkle root or manifest spanning CC BY and CC BY-SA chains is itself a
derivative work of the share-alike data.
