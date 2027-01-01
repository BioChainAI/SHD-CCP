"""The sealed frame: one envelope segment in 128 bytes that can be authenticated and repaired together
(00_Ontology_Core/stream_interop.md, "Sealed frames").

    from sealed_frame import seal_frame, Receiver

Sixteen lanes of 8 bytes:
  0       the envelope header, with 512 added to the Kind
  1-8     up to eight body words, zero padded
  9       a 64-bit keyed tag, in the place of the envelope's XOR word
  10-15   Reed-Solomon repair lanes over lanes 0-9

Repair tries every set of up to six suspect lanes and accepts a candidate only if its tag matches.
Registered, but not reviewed by an outside cryptographer: do not protect live traffic with it yet.
Standard library only. Written to be read, not to be fast or constant-time.
"""

import hmac
from functools import reduce
from itertools import combinations

import interop as ix

WORDS, K, LANES = 8, 10, 16                      # body words, lanes the repair lanes are made from, all lanes
M = LANES - K                                    # repair lanes, and the most corrupted lanes that can be repaired
FRAME_BYTES = 8 * LANES
WINDOW = 1024                                    # how far behind the newest frame a late one may arrive

# ---- SipHash-2-4, 16-byte key, 64-bit tag (Aumasson and Bernstein, 2012) ----


def siphash(key: bytes, data: bytes) -> int:
    if len(key) != 16:
        raise ValueError("the key must be 16 bytes")
    m64 = ix.M64
    k0, k1 = int.from_bytes(key[:8], "little"), int.from_bytes(key[8:], "little")
    v0, v1, v2, v3 = k0 ^ 0x736F6D6570736575, k1 ^ 0x646F72616E646F6D, k0 ^ 0x6C7967656E657261, k1 ^ 0x7465646279746573

    def rounds(n, v0, v1, v2, v3):
        for _ in range(n):
            v0 = (v0 + v1) & m64; v1 = ((v1 << 13 | v1 >> 51) & m64) ^ v0; v0 = (v0 << 32 | v0 >> 32) & m64  # noqa: E702
            v2 = (v2 + v3) & m64; v3 = ((v3 << 16 | v3 >> 48) & m64) ^ v2  # noqa: E702
            v0 = (v0 + v3) & m64; v3 = ((v3 << 21 | v3 >> 43) & m64) ^ v0  # noqa: E702
            v2 = (v2 + v1) & m64; v1 = ((v1 << 17 | v1 >> 47) & m64) ^ v2; v2 = (v2 << 32 | v2 >> 32) & m64  # noqa: E702
        return v0, v1, v2, v3

    data += bytes(7 - len(data) % 8) + bytes([len(data) & 0xFF])
    for i in range(0, len(data), 8):
        m = int.from_bytes(data[i:i + 8], "little")
        v0, v1, v2, v3 = rounds(2, v0, v1, v2, v3 ^ m)
        v0 ^= m
    v0, v1, v2, v3 = rounds(4, v0, v1, v2 ^ 0xFF, v3)
    return v0 ^ v1 ^ v2 ^ v3


# ---- GF(256), polynomial 0x11D, and the Cauchy repair lanes ----

EXP, LOG = [1] * 510, [0] * 256
for _i in range(1, 510):
    _x = EXP[_i - 1] << 1
    EXP[_i] = _x ^ 0x11D if _x & 0x100 else _x
for _i in range(255):
    LOG[EXP[_i]] = _i


def _mul(a: int, b: int) -> int:
    return EXP[LOG[a] + LOG[b]] if a and b else 0


def _inv(a: int) -> int:
    return EXP[255 - LOG[a]]


TIMES = [bytes(_mul(a, b) for b in range(256)) for a in range(256)]       # one translate table per factor


def _scale(a: int, lane: int) -> int:
    return int.from_bytes(lane.to_bytes(8, "big").translate(TIMES[a]), "big")


CAUCHY = [[_inv(i ^ (M + j)) for j in range(K)] for i in range(M)]
COLUMN = [[CAUCHY[i][c] if c < K else int(c - K == i) for i in range(M)] for c in range(LANES)]   # each lane's effect on the syndrome


def _repair_lanes(lanes: list[int]) -> list[int]:
    return [reduce(lambda a, b: a ^ b, (_scale(g, x) for g, x in zip(row, lanes))) for row in CAUCHY]


def _errors(syndrome: list[int], suspects: tuple[int, ...]) -> list[int] | None:
    """What must be added to exactly these lanes to explain the syndrome, or None if nothing does."""
    t, a, s = len(suspects), [[COLUMN[c][r] for c in suspects] for r in range(M)], list(syndrome)
    for c in range(t):
        p = next(r for r in range(c, M) if a[r][c])                       # always there: any six columns are independent
        a[c], a[p], s[c], s[p] = a[p], a[c], s[p], s[c]
        f = _inv(a[c][c])
        a[c], s[c] = [_mul(f, x) for x in a[c]], _scale(f, s[c])
        for r in range(M):
            if r != c and a[r][c]:
                f = a[r][c]
                a[r], s[r] = [x ^ _mul(f, y) for x, y in zip(a[r], a[c])], s[r] ^ _scale(f, s[c])
    return None if any(s[t:]) else s[:t]


# ---- the frame ----


def frame_tag(key: bytes, lanes: list[int], index: int) -> int:
    """The tag covers the header, all eight words, and the 32 bits of the frame number that are not sent."""
    return siphash(key, b"".join(x.to_bytes(8, "big") for x in [*lanes, index >> 16]))


def seal_frame(key: bytes, segment: ix.Segment, index: int) -> bytes:
    """index is the 48-bit frame number. Never use one twice under the same key."""
    if not 0 <= index < 1 << 48:
        raise ValueError("the frame number must fit 48 bits")
    if len(segment.data) > 8 * WORDS:
        raise ValueError(f"a sealed frame holds at most {8 * WORDS} bytes")
    header, *body, _ = ix.seal([segment])                                 # the ordinary checks for this Kind
    header |= ix.SEALED_BIT << 48 | (index & 0xFFFF) << 32
    lanes = [header, *body, *[0] * (WORDS - len(body))]
    lanes.append(frame_tag(key, lanes, index))
    return b"".join(x.to_bytes(8, "big") for x in lanes + _repair_lanes(lanes))


def nearest_index(last: int, seq: int) -> int:
    """The frame number ending in seq that is closest to the last good one (RFC 3711, section 3.3.1)."""
    near = ((max(last, 0) >> 16) + d << 16 | seq for d in (-1, 0, 1))
    return min((i for i in near if 0 <= i < 1 << 48), key=lambda i: abs(i - last))


def open_frame(key: bytes, frame: bytes, last: int = -1) -> tuple[ix.Segment, int]:
    """Repair and check one frame: (segment, frame number). Does not remember frames: use Receiver against replays."""
    if len(frame) != FRAME_BYTES:
        raise ValueError(f"a sealed frame is {FRAME_BYTES} bytes")
    lanes = ix.to_words(frame)
    syndrome = [a ^ b for a, b in zip(_repair_lanes(lanes[:K]), lanes[K:])]
    for t in range(M + 1):
        for suspects in combinations(range(LANES), t):
            errors = _errors(syndrome, suspects)
            if errors is None:
                continue
            fixed = list(lanes)
            for c, e in zip(suspects, errors):
                fixed[c] ^= e
            index = nearest_index(last, fixed[0] >> 32 & 0xFFFF)
            tag = frame_tag(key, fixed[:K - 1], index)
            if hmac.compare_digest(tag.to_bytes(8, "big"), fixed[K - 1].to_bytes(8, "big")):
                return _segment(fixed, index, suspects), index
    raise ValueError("sealed frame: no repair matches the tag")


def _segment(lanes: list[int], index: int, suspects: tuple[int, ...]) -> ix.Segment:
    kind, seq, nbytes = ix.parse_header(lanes[0])
    if not kind & ix.SEALED_BIT or kind ^ ix.SEALED_BIT not in ix.KINDS:
        raise ValueError(f"sealed frame: Kind {kind} is not the sealed form of a registered Kind")
    n = -(-nbytes // 8)
    if n > WORDS or any(lanes[1 + n:K - 1]):
        raise ValueError("sealed frame: bad length or padding")
    plain = [lanes[0] ^ ix.SEALED_BIT << 48, *lanes[1:1 + n]]             # the ordinary envelope, with its XOR word rebuilt
    (segment,) = ix.open_envelope([*plain, reduce(lambda a, b: a ^ b, plain)])
    if segment.report["corrected"]:
        raise ValueError("sealed frame: the sender sealed a damaged word")
    segment.report.update(index=index, repaired_lanes=list(suspects))
    return segment


class Receiver:
    """Opens the frames of one sender under one key, and refuses any frame number it has already accepted."""

    def __init__(self, key: bytes, last: int = -1):
        self.key, self.last, self.seen = key, last, set()

    def open(self, frame: bytes) -> ix.Segment:
        segment, index = open_frame(self.key, frame, self.last)
        if index in self.seen or index <= self.last - WINDOW:
            raise ValueError(f"sealed frame: number {index} was already accepted, or is too old to tell")
        self.last = max(self.last, index)
        self.seen = {i for i in self.seen if i > self.last - WINDOW} | {index}
        return segment
