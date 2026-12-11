"""Reference codec for the five canonical SHD-CCP modes (00_Ontology_Core/five_canonical_modes.md).

    from modes import mode_of_form, read_form, pack, unpack

The mode is a function of the 4-bit Form ID value only, so this module does not
depend on where the Form ID nibble finally sits in the word. `pack` and `unpack`
use the kernel's own Bit_Allocation, so they follow the Ontology header (60-63).
"""

from dataclasses import dataclass

import ontology as ont


@dataclass(frozen=True)
class Mode:
    number: int        # 1..5
    name: str          # Signal, Address, Meaning, Memory, Carrier
    solid: str
    dual: str
    domain: str
    forms: range
    default_form: int


def load_modes(base: dict | None = None) -> list[Mode]:
    base = base or ont.load_base()
    out = []
    for i, (domain, d) in enumerate(base["domains"].items(), 1):
        out.append(Mode(i, d["mode"].split(" ", 1)[1], d["solid"], d["dual"], domain,
                        range(d["forms"][0], d["forms"][1] + 1), int(d["default_form"], 16)))
    return out


def mode_number(form: int) -> int:
    """Mode 1..5 from a Form ID, without a table: 0xF is Carrier, otherwise form >> 2."""
    if not 0 <= form <= 0xF:
        raise ValueError("Form ID is 4 bits")
    return 5 if form == 0xF else (form >> 2) + 1


def mode_of_form(form: int, modes: list[Mode] | None = None) -> Mode:
    return (modes or load_modes())[mode_number(form) - 1]


def read_form(word: int, header_bits: tuple[int, int] = (60, 63)) -> int:
    lo, hi = header_bits
    return (word >> lo) & ((1 << (hi - lo + 1)) - 1)


def _signed(t: str) -> bool:
    return t.startswith("int")


def pack(kernel: dict, values: dict[str, int]) -> int:
    """Build a 64-bit word from field values named as in Bit_Allocation. The header is filled from Form_ID."""
    word = 0
    for f in ont.fields(kernel):
        if f.type == "multiplexer":
            v = ont.form_id(kernel)
        else:
            v = values[f.name]
        lo, hi = (-(1 << (f.width - 1)), (1 << (f.width - 1)) - 1) if _signed(f.type) else (0, (1 << f.width) - 1)
        if type(v) is not int or not lo <= v <= hi:
            raise ValueError(f"{f.name}={v!r} outside {lo}..{hi}")
        word |= (v & ((1 << f.width) - 1)) << f.start
    return word


def unpack(kernel: dict, word: int) -> dict[str, int]:
    if type(word) is not int or not 0 <= word < 1 << 64:
        raise ValueError("word must be uint64")
    out = {}
    for f in ont.fields(kernel):
        v = (word >> f.start) & ((1 << f.width) - 1)
        if _signed(f.type) and v >> (f.width - 1):
            v -= 1 << f.width
        out[f.name] = v
    if out["Form_ID_Header"] != ont.form_id(kernel):
        raise ValueError(f"word carries Form {out['Form_ID_Header']:#x}, kernel is {kernel['Form_ID']}")
    return out


def check_hurwitz(values: dict[str, int]) -> None:
    """Mode I default (0x1): doubled coordinates must be all even or all odd."""
    if len({values[k] & 1 for k in ("A_w", "B_i", "C_j", "D_k")}) != 1:
        raise ValueError("not a Hurwitz quaternion: doubled coordinates mix parities")


def check_octree(values: dict[str, int]) -> None:
    """Mode II default (0x4): bits below the octree level must be zero."""
    level = values["Octree_Level"]
    if level > 18:
        raise ValueError("octree levels 19..63 are reserved")
    low = (1 << (18 - level)) - 1
    if any(values[a] & low for a in ("X", "Y", "Z")):
        raise ValueError(f"coordinates have bits below octree level {level}")
