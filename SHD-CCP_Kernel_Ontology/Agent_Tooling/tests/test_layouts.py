"""The twelve default layouts, the legacy one, and Kind 10 (00_Ontology_Core/default_layouts.md)."""

import json
import random
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import interop as ix  # noqa: E402
import layouts as ly  # noqa: E402
import modes  # noqa: E402

RAIN = 0x9889CE71261658AA                                    # "rain" CAUSES ..., 60% (Ebayednoob Geometric Semiotics)
FLOOD = ly.pack("style-word", form_id=9, core=0x12345678)
TILE = 0x380000103F4CCCCD                                    # a PolyShard-Agent observation


def seg(kind, *words):
    return ix.Segment(kind, b"".join(w.to_bytes(8, "big") for w in words))


def through(*segments):
    return ly.statements(ix.open_envelope(ix.seal(list(segments))))


def link(**v):
    return ly.pack("style-link", **{"style": 2, "on": 1, "amount": 600, "from": 0, "to": 1, **v})


def test_twelve_defaults_and_one_legacy():
    assert [x["number"] for x in ly.SPEC["layouts"]] == list(range(1, 13))
    assert [(x["number"], x["status"], x["kinds"]) for x in ly.SPEC["legacy"]] == [(13, "legacy", [8])]
    assert len(ly.STYLES) == 25 and ly.STYLES[2] == "CAUSES"


@pytest.mark.parametrize("name", ly.LAYOUTS)
def test_every_bit_once_and_the_form_in_its_place(name):
    fields = ly.LAYOUTS[name]["fields"]
    assert sorted(b for f in fields for b in range(f["lsb"], f["lsb"] + f["width"])) == list(range(64))
    assert next(f for f in fields if f["name"] == "form_id")["lsb"] == (60 if name in ly.DEFAULTS else 40)


@pytest.mark.parametrize("name", ly.LAYOUTS)
def test_round_trip(name):
    rnd, layout = random.Random(name), ly.LAYOUTS[name]
    for _ in range(200):
        v = {}
        for f in layout["fields"]:
            size = 1 << f["width"]
            v[f["name"]] = 0 if f.get("zero") else rnd.randrange(size) - (size // 2 if f.get("signed") else 0)
        v["form_id"] = rnd.randint(*layout["forms"])
        got = ly.unpack(name, ly.pack(name, **v))
        if layout.get("even_parity"):
            v.pop("parity"), got.pop("parity")
        assert got == v


def test_registered_kinds_and_layouts_agree():
    used = [k for x in ly.LAYOUTS.values() for k in x["kinds"]]
    assert set(used) == set(ix.KINDS) - {ix.KIND_ID["LEXICON2_TEXT"]}     # Kind 4 is text, not words
    assert all(ix.KINDS[k]["row_parity"] <= bool(x.get("even_parity")) for x in ly.LAYOUTS.values() for k in x["kinds"])


def test_mode_layouts_are_the_five_default_kernels():
    kernels = {k["Form_ID"]: k for k in map(modes.ont.read_kernel, modes.ont.kernel_files()) if k["Status"] != "[OPEN]"}
    for name, form in (("signal", "0x1"), ("address", "0x4"), ("meaning", "0x8"), ("memory", "0xC"), ("carrier", "0xF")):
        spans = {(int(a[:2]), int(a[3:])) for a in kernels[form]["Bit_Allocation"]}
        assert spans == {(f["lsb"], f["lsb"] + f["width"] - 1) for f in ly.LAYOUTS[name]["fields"]}


def test_golden_words():
    assert ly.unpack("einstein-tile", 0x169A542304112233) == ly.unpack("einstein-tile-legacy", 0x69A5412304112233)
    assert ly.unpack("blackwell-word", 0x9841D88D8B003CEA)["payload16"] == 60
    f = ly.unpack("style-word", RAIN)
    assert (f["form_id"], ly.STYLES[f["style"]], f["amount"]) == (9, "CAUSES", 600)
    assert link(back=1) == 0xF000000001165801


def test_kind_10_layouts_share_the_style_place_and_differ_by_form():
    place = [{(f["name"], f["lsb"], f["width"]) for f in ly.LAYOUTS[n]["fields"]} for n in ("style-word", "style-link")]
    assert {("parity", 59, 1), ("style", 19, 5), ("on", 18, 1), ("amount", 8, 10)} <= place[0] & place[1]
    assert set(range(16)) == {*range(0, 15), 15} and ly.LAYOUTS["style-word"]["forms"] == [0, 14] and ly.LAYOUTS["style-link"]["forms"] == [15, 15]
    assert ly.read_semiotic(RAIN)[0] == "style-word" and ly.read_semiotic(link())[0] == "style-link"


def test_a_style_word_points_to_the_next_word():
    assert through(seg(ly.SEMIOTIC, RAIN, FLOOD)) == [((0, 0), 2, 600, (0, 1))]
    for bad in ((RAIN,), (RAIN, link())):
        with pytest.raises(ValueError, match="followed by a style word"):
            through(seg(ly.SEMIOTIC, *bad))


def test_a_link_relates_words_of_another_layout_without_changing_them():
    tiles = seg("EINSTEIN2_TILES", TILE, TILE ^ 1)
    env = ix.open_envelope(ix.seal([tiles, seg(ly.SEMIOTIC, link(back=1))]))
    assert env[0].data == tiles.data and ly.statements(env) == [((0, 0), 2, 600, (0, 1))]
    assert through(seg(ly.SEMIOTIC, FLOOD, FLOOD, link(**{"from": 1, "to": 0}))) == [((0, 1), 2, 600, (0, 0))]


def test_links_that_point_nowhere_are_refused():
    with pytest.raises(ValueError, match="no segment 1 back"):
        through(seg(ly.SEMIOTIC, link(back=1)))
    with pytest.raises(ValueError, match="only 1 words"):
        through(seg("EINSTEIN2_TILES", TILE), seg(ly.SEMIOTIC, link(back=1)))
    with pytest.raises(ValueError, match="holds bytes"):
        through(ix.Segment("LEXICON2_TEXT", b"sixteen bytes ok"), seg(ly.SEMIOTIC, link(back=1)))


@pytest.mark.parametrize("v", [{"style": 25}, {"on": 0}, {"amount": 1001}, {"style": 0, "on": 0, "amount": 0}])
def test_bad_style_fields_are_refused(v):
    with pytest.raises(ValueError):
        through(seg(ly.SEMIOTIC, FLOOD, FLOOD, link(**v)))


def test_reserved_link_bits_are_refused():
    with pytest.raises(ValueError, match="reserved"):
        ly.read_semiotic(link() ^ 0b11 << 56)


@pytest.mark.parametrize("word", [0, 1, 2])
def test_any_single_flip_in_a_kind_10_segment_is_repaired(word):
    body = [RAIN, FLOOD, link()]
    for bit in range(64):
        env = ix.seal([seg(ly.SEMIOTIC, *body)])
        env[1 + word] ^= 1 << bit
        assert ix.open_envelope(env)[0].words == body


def test_the_claims_registry_lists_every_default_layout():
    claims = json.loads((ly.ont.CORE / "form_claims.json").read_text())["layouts"]
    live = {x["default_layout"] for x in claims if "default_layout" in x}
    assert live == {f"{x['number']}" for x in ly.SPEC["layouts"][:2] + ly.SPEC["layouts"][7:]} | {"3-7"}
    assert all("default_layout" in x or "superseded_by" in x or x.get("teaching_only") for x in claims)
