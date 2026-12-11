"""The five canonical modes: partition, default kernels and the reference codec."""

import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import modes  # noqa: E402
import ontology as ont  # noqa: E402

SOLIDS = {"tetrahedron": (4, 6, 4), "cube": (8, 12, 6), "octahedron": (6, 12, 8),
          "dodecahedron": (20, 30, 12), "icosahedron": (12, 30, 20)}  # V, E, F


def default_kernel(form: int) -> dict:
    for p in ont.kernel_files():
        k = json.loads(p.read_text())
        if ont.form_id(k) == form and k["Status"] != "[OPEN]":
            return k
    raise LookupError(form)


def test_five_modes_partition_the_forms():
    ms = modes.load_modes()
    assert [m.name for m in ms] == ["Signal", "Address", "Meaning", "Memory", "Carrier"]
    assert sorted(f for m in ms for f in m.forms) == list(range(16))
    assert {m.solid for m in ms} == set(SOLIDS)


def test_duals_are_consistent():
    by_solid = {m.solid: m for m in modes.load_modes()}
    for m in by_solid.values():
        assert by_solid[m.dual].dual == m.solid
        v, e, f = SOLIDS[m.solid]
        assert SOLIDS[m.dual] == (f, e, v) and v - e + f == 2


@pytest.mark.parametrize("form", range(16))
def test_shift_rule_matches_table(form):
    m = modes.mode_of_form(form)
    assert form in m.forms and modes.mode_number(form) == m.number


@pytest.mark.parametrize("m", modes.load_modes(), ids=lambda m: m.name)
def test_every_mode_has_a_complete_default_kernel(m):
    k = default_kernel(m.default_form)
    assert m.default_form in m.forms and k["Domain"] == m.domain
    assert not ont.lint_allocation("k", k, ont.load_base())


def test_signal_roundtrip_and_hurwitz_rule():
    k = default_kernel(0x1)
    unit = {"A_w": 1, "B_i": -1, "C_j": 1, "D_k": -1}  # (1 - i + j - k) / 2, a unit of 2T
    w = modes.pack(k, unit)
    assert modes.read_form(w) == 0x1 and modes.unpack(k, w) | {} == unit | {"Form_ID_Header": 1}
    modes.check_hurwitz(unit)
    with pytest.raises(ValueError):
        modes.check_hurwitz({"A_w": 2, "B_i": 1, "C_j": 0, "D_k": 0})


def test_address_octree_rule():
    k = default_kernel(0x4)
    cell = {"X": 3 << 16, "Y": 1 << 16, "Z": 0, "Octree_Level": 2}
    assert modes.unpack(k, modes.pack(k, cell))["X"] == 3 << 16
    modes.check_octree(cell)
    with pytest.raises(ValueError):
        modes.check_octree(cell | {"Z": 1})


def test_memory_and_carrier_roundtrip():
    mem = default_kernel(0xC)
    faces = {f"Face_{i:02d}_State": (7 * i) % 32 for i in range(1, 13)}
    assert {k: v for k, v in modes.unpack(mem, modes.pack(mem, faces)).items() if k in faces} == faces
    car = default_kernel(0xF)
    vals = {"Carried_Payload": 0xDEADBEEF, "Sequence": 42, "Kind": 1023, "Frame": 3}
    w = modes.pack(car, vals)
    assert w >> 60 == 0xF and modes.mode_of_form(modes.read_form(w)).solid == "octahedron"


def test_pack_rejects_out_of_range_and_wrong_form():
    k = default_kernel(0x1)
    with pytest.raises(ValueError):
        modes.pack(k, {"A_w": 1 << 14, "B_i": 0, "C_j": 0, "D_k": 0})
    with pytest.raises(ValueError):
        modes.unpack(k, 0x4 << 60)
