"""Dual-parity Carrier envelope: one stream that carries five-modes tiles, shdccp/2 streams,
Blackwell words and LEXICON/2 text side by side (00_Ontology_Core/stream_interop.md).

    from interop import Segment, seal, open_envelope

A segment is   H  B_1 .. B_n  T
  H   a Mode V Octahedral Carrier tile: Form 0xF, Frame 1, Kind, Sequence = segment number,
      Carried_Payload = body length in bytes.
  B   the native content, 8 bytes per word, big-endian, zero padded.
  T   longitudinal (column) parity: H xor B_1 xor .. xor B_n.

Every reader can check T without knowing the kind. Kinds whose words carry their own even parity
(BLACKWELL_WORDS, SEMIOTIC_WORDS, ORDER_LINKS) add transverse (row) parity, and the two together locate and fix any single flipped bit.
"""

import json
from dataclasses import dataclass, field
from functools import reduce

import ontology as ont

M64 = (1 << 64) - 1
FRAME_FIRST = 1
REGISTRY = json.loads((ont.CORE / "carrier_kinds.json").read_text())
KINDS = {int(k): v for k, v in REGISTRY["kinds"].items()}
SEALED_BIT = REGISTRY["sealed_bit"]                   # added to a Kind in a sealed frame (sealed_frame.py)
KIND_ID = {v["name"]: k for k, v in KINDS.items()}


def even(word: int) -> bool:
    return bin(word).count("1") % 2 == 0


def header_word(kind: int, seq: int, nbytes: int) -> int:
    if kind not in KINDS:
        raise ValueError(f"unregistered kind {kind}")
    if not 0 <= nbytes < 1 << 32:
        raise ValueError("segment too long")
    return (0xF << 60) | (FRAME_FIRST << 58) | (kind << 48) | ((seq & 0xFFFF) << 32) | nbytes


def parse_header(word: int) -> tuple[int, int, int]:
    if word >> 60 != 0xF or (word >> 58) & 3 != FRAME_FIRST:
        raise ValueError(f"not a Carrier header word: {word:016X}")
    return (word >> 48) & 0x3FF, (word >> 32) & 0xFFFF, word & 0xFFFFFFFF


def to_words(data: bytes) -> list[int]:
    data += bytes(-len(data) % 8)
    return [int.from_bytes(data[i:i + 8], "big") for i in range(0, len(data), 8)]


def from_words(words: list[int], nbytes: int) -> bytes:
    return b"".join(w.to_bytes(8, "big") for w in words)[:nbytes]


@dataclass
class Segment:
    kind: str
    data: bytes
    report: dict = field(default_factory=dict)

    @property
    def words(self) -> list[int]:
        return to_words(self.data)


def seal(segments: list[Segment]) -> list[int]:
    out = []
    for seq, s in enumerate(segments):
        k = KIND_ID[s.kind]
        if KINDS[k]["body"] == "words" and len(s.data) % 8:
            raise ValueError(f"{s.kind} body must be whole 64-bit words")
        if KINDS[k]["row_parity"]:
            bad = [i for i, w in enumerate(s.words) if not even(w)]
            if bad:
                raise ValueError(f"{s.kind}: words {bad} break their own even parity")
        h = header_word(k, seq, len(s.data))
        body = to_words(s.data)
        out += [h, *body, reduce(lambda a, b: a ^ b, body, h)]
    return out


def open_envelope(words: list[int]) -> list[Segment]:
    """Read every segment, check both parities, fix a single flipped bit where both are present.
    Raises ValueError on damage it cannot repair."""
    segs, i = [], 0
    while i < len(words):
        kind, seq, nbytes = parse_header(words[i])
        if kind ^ SEALED_BIT in KINDS:
            raise ValueError(f"segment {len(segs)}: kind {kind} is a sealed frame; open it with sealed_frame.py")
        if kind not in KINDS:
            raise ValueError(f"segment {len(segs)}: unregistered kind {kind}")
        n = -(-nbytes // 8)
        if i + n + 2 > len(words):
            raise ValueError(f"segment {seq}: truncated")
        h, body, t = words[i], list(words[i + 1:i + 1 + n]), words[i + 1 + n]
        syndrome = reduce(lambda a, b: a ^ b, body, h) ^ t
        report = {"seq": seq, "column_parity": syndrome == 0, "corrected": None}
        if KINDS[kind]["row_parity"]:
            odd = [j for j, w in enumerate(body) if not even(w)]
            report["row_parity"] = not odd
            if syndrome and len(odd) == 1 and bin(syndrome).count("1") == 1:
                body[odd[0]] ^= syndrome
                report["corrected"] = {"word": odd[0], "bit": syndrome.bit_length() - 1}
            elif syndrome or odd:
                raise ValueError(f"segment {seq}: uncorrectable (rows {odd}, column syndrome {syndrome:016X})")
        elif syndrome:
            raise ValueError(f"segment {seq}: column parity failed (syndrome {syndrome:016X})")
        segs.append(Segment(KINDS[kind]["name"], from_words(body, nbytes), report))
        i += n + 2
    return segs


# shdccp/2 framed streams travel as binary and come back in RFC 07 canonical case.

def shdccp2_to_bytes(stream_hex: str) -> bytes:
    return bytes.fromhex(stream_hex)


def shdccp2_from_bytes(data: bytes) -> str:
    out, p = [], 0
    while p < len(data):
        packet, length = data[p:p + 8], int.from_bytes(data[p + 8:p + 12], "big")
        out.append(packet.hex().upper() + data[p + 8:p + 12 + length].hex())
        p += 12 + length
    if p != len(data):
        raise ValueError("malformed shdccp/2 frame")
    return "".join(out)
