"""Check all public demonstration scenarios and decision records."""

import json

import pytest

from dashboard.simulation import CASES, METHODS, solve


@pytest.mark.parametrize("case", CASES)
@pytest.mark.parametrize("method", METHODS)
def test_dashboard_trace(case, method):
    run = solve(case, method)
    json.dumps(run, allow_nan=False)
    jobs = run["jobs"]
    size = CASES[case][1] * CASES[case][2]
    assert sorted(job["id"] for job in jobs) == list(range(1, size + 1))
    assert run["duration"] == max(j["end"] for j in jobs)
    records = {job["id"]: job for job in jobs}
    for i in range(run["count"]):
        previous = None
        for job in [j for j in jobs if j["unit"] == i]:
            assert job["release"] <= job["start"] <= job["pick"] < job["depart"]
            assert job["depart"] < job["drop"] < job["end"]
            if previous:
                assert previous["end"] <= job["start"]
                assert previous["target"] == job["origin"]
            previous = job
            decision = job["decision"]
            assert decision["time"] == job["start"]
            assert decision["candidate_count"] == len(job["candidates"])
            assert job["candidates"][decision["executed_index"]]["id"] == job["id"]
            for action in job["candidates"]:
                other = records[action["id"]]
                assert other["unit"] == i
                assert other["release"] <= job["start"] <= other["start"]
            if method != "ssr":
                assert decision["selected_index"] == 0


def test_solvers_change_the_schedule():
    for case in ("CR-01", "RL-01"):
        orders = {tuple(j["id"] for j in solve(case, m)["jobs"]) for m in METHODS}
        assert len(orders) >= 3


def test_private_replays_require_opt_in(tmp_path, monkeypatch):
    from dashboard import __main__ as server

    index = {
        "RL1-00": {"ssr": 1},
        "RL1-01": ["ssr"],
        "RL1-02": {"ssr": 0},
        "RL1-03": {"unknown": 1},
        "other": {"fifo": 1},
    }
    (tmp_path / "index.json").write_text(json.dumps(index), encoding="utf-8")
    monkeypatch.setattr(server, "REPLAYS", None)
    assert server.catalog() == {}
    monkeypatch.setattr(server, "REPLAYS", tmp_path.resolve())
    assert server.catalog() == {"RL1-00": {"ssr": 1}}
