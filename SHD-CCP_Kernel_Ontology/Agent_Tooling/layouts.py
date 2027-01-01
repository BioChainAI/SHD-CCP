"""The twelve default kernel layouts and the legacy one (00_Ontology_Core/default_layouts.json).

    from layouts import pack, unpack, statements, orders

pack and unpack work for all thirteen by id. statements reads the relations in an opened envelope (Kind 10,
SEMIOTIC_WORDS) and orders reads the step order (Kind 11, ORDER_LINKS). Both are described in
00_Ontology_Core/default_layouts.md.
"""

import json
from graphlib import CycleError, TopologicalSorter

import interop as ix
import ontology as ont

SPEC = json.loads((ont.CORE / "default_layouts.json").read_text())
DEFAULTS = {L["id"]: L for L in SPEC["layouts"]}
LEGACY = {L["id"]: L for L in SPEC["legacy"]}
LAYOUTS = {**DEFAULTS, **LEGACY}
STYLES = ["", *SPEC["styles"]]
SEMIOTIC, ORDER = "SEMIOTIC_WORDS", "ORDER_LINKS"
LINKS = STYLES.index("LINKS")
LINK_FORM = 15


def pack(layout_id: str, **values: int) -> int:
    """Fields left out are 0, except a Form with only one legal value. Even parity is filled in where the layout has it."""
    layout = LAYOUTS[layout_id]
    lo, hi = layout["forms"]
    if lo == hi:
        values.setdefault("form_id", lo)
    word = 0
    for f in layout["fields"]:
        v, size = values.pop(f["name"], 0), 1 << f["width"]
        low, high = (-size // 2, size // 2) if f.get("signed") else (0, 1 if f.get("zero") else size)
        if type(v) is not int or not low <= v < high:
            raise ValueError(f"{layout_id}: {f['name']} = {v} is out of range")
        word |= (v % size) << f["lsb"]
    if values:
        raise ValueError(f"{layout_id} has no field {', '.join(values)}")
    if layout.get("even_parity") and not ix.even(word):
        word ^= 1 << 59
    unpack(layout_id, word)
    return word


def unpack(layout_id: str, word: int) -> dict[str, int]:
    layout, out = LAYOUTS[layout_id], {}
    if type(word) is not int or not 0 <= word <= ix.M64:
        raise ValueError("word must be uint64")
    for f in layout["fields"]:
        v = (word >> f["lsb"]) & ((1 << f["width"]) - 1)
        if f.get("signed") and v >> (f["width"] - 1):
            v -= 1 << f["width"]
        if f.get("zero") and v:
            raise ValueError(f"{layout_id}: {f['name']} must be 0")
        out[f["name"]] = v
    if not layout["forms"][0] <= out["form_id"] <= layout["forms"][1]:
        raise ValueError(f"{layout_id} does not use Form {out['form_id']}")
    if layout.get("even_parity") and not ix.even(word):
        raise ValueError(f"{layout_id}: odd parity")
    return out


def check_style(style: int, on: int, amount: int) -> None:
    if style > 24:
        raise ValueError(f"style {style} is not in use")
    if on != (style > 0):
        raise ValueError("the flag and the style disagree")
    if amount > (1000 if style else 0):
        raise ValueError(f"amount {amount} is not allowed here")


def read_semiotic(word: int) -> tuple[str, dict[str, int]]:
    """One Kind 10 word: ('style-word' or 'style-link', its fields)."""
    kind = "style-link" if word >> 60 == LINK_FORM else "style-word"
    f = unpack(kind, word)
    check_style(f["style"], f["on"], f["amount"])
    if kind == "style-link" and not f["style"]:
        raise ValueError("a link needs a style")
    return kind, f


def _ends(segments: list[ix.Segment | None], s: int, i: int, f: dict[str, int]) -> tuple[tuple[int, int], tuple[int, int]]:
    """The two places a style link names, as (segment number, word number)."""
    t = s - f["back"]
    if t < 0:
        raise ValueError(f"segment {s}, word {i}: there is no segment {f['back']} back")
    if segments[t] is None:
        raise ValueError(f"segment {s}, word {i}: segment {t} was lost")
    if ix.KINDS[ix.KIND_ID[segments[t].kind]]["body"] != "words":
        raise ValueError(f"segment {s}, word {i}: {segments[t].kind} holds bytes, not words")
    n = len(segments[t].words)
    if f["from"] >= n or f["to"] >= n:
        raise ValueError(f"segment {s}, word {i}: segment {t} has only {n} words")
    return (t, f["from"]), (t, f["to"])


def statements(segments: list[ix.Segment | None]) -> list[tuple[tuple[int, int], int, int, tuple[int, int]]]:
    """Every relation in an envelope, as (from, style, amount, to). A place is (segment number, word number).
    Pass None for a segment that was lost, so that the others keep their numbers."""
    out = []
    for s, seg in enumerate(segments):
        if seg is None or seg.kind != SEMIOTIC:
            continue
        words = [read_semiotic(w) for w in seg.words]
        for i, (kind, f) in enumerate(words):
            if kind == "style-word":
                if not f["style"]:
                    continue
                if i + 1 == len(words) or words[i + 1][0] != "style-word":
                    raise ValueError(f"segment {s}, word {i}: a styled word must be followed by a style word")
                out.append(((s, i), f["style"], f["amount"], (s, i + 1)))
                continue
            a, b = _ends(segments, s, i, f)
            out.append((a, f["style"], f["amount"], b))
    return out


def orders(segments: list[ix.Segment | None]) -> list[tuple[tuple[int, int], int, tuple[int, int]]]:
    """Every "before" in an envelope, as (first, confidence, then). Raises ValueError if the links form a loop."""
    out, before = [], {}
    for s, seg in enumerate(segments):
        if seg is None or seg.kind != ORDER:
            continue
        for i, w in enumerate(seg.words):
            f = unpack("style-link", w)
            check_style(f["style"], f["on"], f["amount"])
            if f["style"] != LINKS:
                raise ValueError(f"segment {s}, word {i}: an order link uses style {LINKS}, LINKS, not {f['style']}")
            a, b = _ends(segments, s, i, f)
            if segments[a[0]].kind == ORDER:
                raise ValueError(f"segment {s}, word {i}: an order link points to another link, not to a step")
            out.append((a, f["amount"], b))
            before.setdefault(b, set()).add(a)
    try:
        TopologicalSorter(before).prepare()
    except CycleError as e:
        raise ValueError("the order links form a loop: " + " before ".join(map(str, e.args[1]))) from None
    return out
