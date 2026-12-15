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
