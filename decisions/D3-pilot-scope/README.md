# D3 · Pilot scope

| | |
| :--- | :--- |
| **Status** | `[DECIDED]` 2026-12-12 by Hermes: **B, Genesis 1–11 and John 1, plus Psalm 119, Lamentations 1 and Jeremiah 10** |
| **Blocks** | Nothing yet; sets the size of Phase 1 |
| **Recommended** | B: Genesis 1–11 and John 1, plus Psalm 119, Lamentations 1 and Jeremiah 10 |
| **Interactive path** | [`/decisions/#/decisions/D3`](../index.html#/decisions/D3) |
| **Log** | [`LOG.md`](LOG.md) |

## Decision

On 2026-12-12 Hermes chose the recommended option, **B: Genesis 1–11 and John 1, plus Psalm 119, Lamentations 1 and Jeremiah 10**.

## The question

Which text should the first biochains carry, before any whole-canon run?

## Options

| Option | Passages | Claims it can test | Claims it cannot |
| :--- | :--- | :--- | :--- |
| **A · Minimal pair** | Genesis 1–11, John 1 | SC1, SC4, SC5, GV1–GV5, LS3, LS6; the Babel chiasm (Gen 11:1–9) for GV6 | SC2 (no alphabetic acrostic), SC3 (no large MT–LXX divergence), Aramaic tokens |
| **B · Minimal pair plus test cases** | A, plus Psalm 119, Lamentations 1, Jeremiah 10 | Everything A can, plus SC2 (two acrostics), SC3 (Jeremiah's LXX is shorter and reordered), and an Aramaic verse (Jer 10:11) for the language field | Whole-book structure claims |
| **C · Two whole books** | Genesis, John | All book-level context windows; more statistics | SC2, SC3 as in A; about ten times the data |
| **D · Full canon** | All 85 books | Everything | Slowest first result; errors found late are expensive |

## Recommendation

**B.** The plan first recommended A. Building this comparison showed that A cannot run SC2 or SC3, so two of the
five scripture claims would wait for Phase 4 with no pilot evidence. B adds four chapters and covers every claim,
the Aramaic case and both acrostic types (Psalm 119 in eight-verse stanzas, Lamentations 1 one verse per letter).
