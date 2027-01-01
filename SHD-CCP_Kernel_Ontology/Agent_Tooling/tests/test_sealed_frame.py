"""Sealed frames (00_Ontology_Core/stream_interop.md, "Sealed frames")."""

import random
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import interop as ix  # noqa: E402
import sealed_frame as sf  # noqa: E402

KEY = bytes(range(16))
# Written by hyper-cap research/plan-and-seal/seal_checks.py, which shares no code with sealed_frame.py.
GOLDEN_INDEX = 70001
GOLDEN_WORDS = [0xF00000000000FFFF + (i << 16) for i in range(8)]
GOLDEN = bytes.fromhex(
    "F609117100000040F00000000000FFFFF00000000001FFFFF00000000002FFFFF00000000003FFFFF00000000004FFFF"
    "F00000000005FFFFF00000000006FFFFF00000000007FFFF7AD5C4176DE0AB76075E59C969B3AC505DF1C39D575F68E9"
    "0C6DB3583006C4C5D5D8E1AA34BECCA5757B9A2C553E7114D133B757D3A26831")


def tiles(words=GOLDEN_WORDS, kind="EINSTEIN2_TILES"):
    return ix.Segment(kind, b"".join(w.to_bytes(8, "big") for w in words))


def damage(frame, lanes, rnd):
    out = bytearray(frame)
    for lane in lanes:
        out[8 * lane + rnd.randrange(8)] ^= rnd.randrange(1, 256)
    return bytes(out)


def test_siphash_published_vector():
    assert sf.siphash(KEY, bytes(range(15))) == 0xA129CA6149BE45E5        # SipHash paper, appendix A


def test_golden_frame():
    assert sf.seal_frame(KEY, tiles(), GOLDEN_INDEX) == GOLDEN
    seg, index = sf.open_frame(KEY, GOLDEN, last=70000)
    assert (seg.kind, seg.words, index) == ("EINSTEIN2_TILES", GOLDEN_WORDS, GOLDEN_INDEX)


@pytest.mark.parametrize("kind", ix.KINDS)
def test_every_kind_and_length_round_trips(kind):
    k = ix.KINDS[kind]
    for n in (0, 8, 24, 64) if k["body"] == "words" else (0, 1, 13, 64):
        seg = ix.Segment(k["name"], bytes(n) if k["row_parity"] else bytes(range(1, n + 1)))
        got, _ = sf.open_frame(KEY, sf.seal_frame(KEY, seg, 5))
        assert (got.kind, got.data) == (seg.kind, seg.data)


def test_every_registered_kind_leaves_the_sealed_bit_free():
    low, high = ix.REGISTRY["assignable"]
    assert all(low <= k <= high < ix.SEALED_BIT - 1 for k in ix.KINDS)


def test_an_ordinary_reader_refuses_a_sealed_frame():
    with pytest.raises(ValueError, match="kind 521 is a sealed frame"):
        ix.open_envelope(ix.to_words(GOLDEN))


def test_any_single_flipped_bit_is_repaired():
    for bit in range(1024):
        bad = (int.from_bytes(GOLDEN, "big") ^ 1 << bit).to_bytes(128, "big")
        seg, _ = sf.open_frame(KEY, bad, last=70000)
        assert seg.words == GOLDEN_WORDS and seg.report["repaired_lanes"] == [15 - bit // 64]


@pytest.mark.parametrize("t", range(2, 7))
def test_up_to_six_corrupted_lanes_are_repaired(t):
    rnd = random.Random(t)
    for _ in range(3):
        lanes = sorted(rnd.sample(range(16), t))
        seg, _ = sf.open_frame(KEY, damage(GOLDEN, lanes, rnd), last=70000)
        assert seg.words == GOLDEN_WORDS and seg.report["repaired_lanes"] == lanes


def test_seven_corrupted_lanes_and_a_wrong_key_are_refused():
    for key, frame in ((KEY, damage(GOLDEN, range(7), random.Random(7))), (bytes(16), GOLDEN)):
        with pytest.raises(ValueError, match="no repair matches"):
            sf.open_frame(key, frame, last=70000)


def test_replayed_and_old_frames_are_refused_and_late_ones_are_not():
    frames = [sf.seal_frame(KEY, tiles([i]), i) for i in (0, 1, 2, 2000)]
    rx = sf.Receiver(KEY)
    assert [rx.open(f).words for f in (frames[0], frames[2], frames[1])] == [[0], [2], [1]]
    for again in frames[:3]:
        with pytest.raises(ValueError, match="already accepted"):
            rx.open(again)
    rx = sf.Receiver(KEY)
    rx.open(frames[3])
    with pytest.raises(ValueError, match="too old"):
        rx.open(frames[0])


def test_the_frame_number_survives_losses_up_to_half_its_range():
    assert sf.nearest_index(70000, (70000 + 32767) & 0xFFFF) == 70000 + 32767
    assert sf.nearest_index(70000, (70000 + 32769) & 0xFFFF) != 70000 + 32769
    assert sf.nearest_index(65535, 0) == 65536 and sf.nearest_index(-1, 0) == 0


def resealed(header=None, words=GOLDEN_WORDS):
    lanes = [header or ix.to_words(GOLDEN)[0], *words]
    lanes.append(sf.frame_tag(KEY, lanes, GOLDEN_INDEX))
    return b"".join(x.to_bytes(8, "big") for x in lanes + sf._repair_lanes(lanes))


@pytest.mark.parametrize("header, why", [
    (0xF409117100000040, "sealed form"),                                  # the bit is not set
    (0xF605117100000040, "sealed form"),                                  # Kind 5 is not registered
    (0xF609117100000048, "length"),
    (0xF609117100000038, "padding"),                                      # the eighth word is not zero
])
def test_a_valid_tag_does_not_excuse_a_bad_header(header, why):
    with pytest.raises(ValueError, match=why):
        sf.open_frame(KEY, resealed(header), last=70000)


def test_what_cannot_be_sealed():
    for seg, index in ((tiles([1] * 9), 0), (tiles(), 1 << 48), (tiles([1], "BLACKWELL_WORDS"), 0)):
        with pytest.raises(ValueError):
            sf.seal_frame(KEY, seg, index)
    with pytest.raises(ValueError, match="16 bytes"):
        sf.seal_frame(b"short", tiles(), 0)
