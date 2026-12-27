"""Dual-parity Carrier envelope. Vectors from the shdccp/2 contract suites (CC0-1.0, RFC 07)."""

import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import interop as ix  # noqa: E402
import modes  # noqa: E402

GOLDEN = 0x9841D88D8B003CEA                                  # crystallize(bytes 0..59)
PACKETS = [GOLDEN, 0x98BE82D670000100, 0x90BE83983D0001FF, 0x9036B17BB9000B06]
HELLO = "986E84316800051400000006b4596d96cb78"                # shdccp2_chunk hello_0 frame
LEX = "opaque placeholder bytes standing in for a LEXICON/2 text \u2014 not a real entry".encode()


def tiles() -> bytes:
    ks = (json.loads(p.read_text()) for p in ix.ont.kernel_files())
    k = next(k for k in ks if k["Form_ID"] == "0x4" and k["Status"] != "[OPEN]")
    w = modes.pack(k, {"X": 3 << 16, "Y": 1 << 16, "Z": 0, "Octree_Level": 2})
    return w.to_bytes(8, "big")


def mixed():
    return [ix.Segment("FIVE_MODES_TILES", tiles()),
            ix.Segment("SHDCCP2_STREAM", ix.shdccp2_to_bytes(HELLO)),
            ix.Segment("BLACKWELL_WORDS", b"".join(p.to_bytes(8, "big") for p in PACKETS)),
            ix.Segment("LEXICON2_TEXT", LEX)]


def test_contract_packets_have_even_parity():
    assert all(ix.even(p) for p in PACKETS)


def test_roundtrip_is_byte_exact():
    out = ix.open_envelope(ix.seal(mixed()))
    assert [s.data for s in out] == [s.data for s in mixed()]
    assert ix.shdccp2_from_bytes(out[1].data) == HELLO
    assert all(s.report["column_parity"] for s in out)


def test_einstein_tiles_travel_under_their_own_kinds():
    # Decision D1: the same tile before and after its Form moved from bits 40-43 to 60-63.
    old, new = 0x69A5412304112233, 0x169A542304112233
    assert ix.KIND_ID["EINSTEIN1_TILES"] == 8 and ix.KIND_ID["EINSTEIN2_TILES"] == 9
    assert (old >> 40) & 0xF == new >> 60 == 1
    assert new == ((old >> 40) & 0xF) << 60 | (old >> 44) << 40 | old & ((1 << 40) - 1)
    segs = [ix.Segment("EINSTEIN1_TILES", old.to_bytes(8, "big")), ix.Segment("EINSTEIN2_TILES", new.to_bytes(8, "big"))]
    out = ix.open_envelope(ix.seal(segs))
    assert [(s.kind, s.words) for s in out] == [("EINSTEIN1_TILES", [old]), ("EINSTEIN2_TILES", [new])]


def test_kinds_held_for_scripture_are_not_registered():
    assert not {5, 6, 7} & set(ix.KINDS)


def test_headers_are_carrier_tiles():
    for w in ix.seal(mixed()):
        if w >> 60 == 0xF and (w >> 58) & 3 == 1:
            assert modes.mode_of_form(modes.read_form(w)).name == "Carrier"


def test_tile_words_keep_their_mode():
    seg = ix.open_envelope(ix.seal(mixed()))[0]
    assert modes.mode_of_form(seg.words[0] >> 60).name == "Address"


@pytest.mark.parametrize("bit", [0, 17, 59, 63])
@pytest.mark.parametrize("word", range(len(PACKETS)))
def test_single_bit_in_blackwell_words_is_corrected(word, bit):
    env = ix.seal(mixed())
    start = env.index(next(w for w in env if w >> 60 == 0xF and (w >> 48) & 0x3FF == 3)) + 1
    env[start + word] ^= 1 << bit
    seg = ix.open_envelope(env)[2]
    assert seg.words == PACKETS and seg.report["corrected"] == {"word": word, "bit": bit}


@pytest.mark.parametrize("seg_index", [0, 1, 3])
def test_single_bit_elsewhere_is_detected(seg_index):
    env = ix.seal(mixed())
    starts, i = [], 0
    while i < len(env):
        starts.append(i)
        i += -(-(env[i] & 0xFFFFFFFF) // 8) + 2
    env[starts[seg_index] + 1] ^= 1 << 5
    with pytest.raises(ValueError):
        ix.open_envelope(env)


def test_two_bits_in_one_blackwell_word_are_refused():
    env = ix.seal(mixed())
    start = env.index(next(w for w in env if w >> 60 == 0xF and (w >> 48) & 0x3FF == 3)) + 1
    env[start] ^= 0b11
    with pytest.raises(ValueError):
        ix.open_envelope(env)


def test_seal_refuses_bad_blackwell_word():
    with pytest.raises(ValueError):
        ix.seal([ix.Segment("BLACKWELL_WORDS", (GOLDEN ^ 1).to_bytes(8, "big"))])
