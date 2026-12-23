import pytest

from ssr_de.acceleration import Kernels, ReuseBasedHybridEvaluation
from ssr_de.crane_rules import FIFONearest
from ssr_de.demo import CraneCase, Task, crane_example, locomotive_example
from ssr_de.lookahead import Forecast, confirm_trip, select_crane_action
from ssr_de.three_cranes import example as three_crane_example
from ssr_de.three_cranes import positions


def test_paper_implementation_names():
    assert Kernels is ReuseBasedHybridEvaluation
    assert ReuseBasedHybridEvaluation.LABELS == {
        "original": "Original",
        "reuse": "Reuse",
        "hybrid": "Reuse + Hybrid",
    }
    assert Kernels("reuse").label == "Reuse"


def test_rollout_uses_only_announced_tasks():
    env = CraneCase([Task(0, 3, 1, 3, 10), Task(1, 1, 2, 7, 1)])
    state = env.next_event()
    assert state.known == (0,)
    move = FIFONearest().propose(env, state)[0]
    assert env.rollout(state, move) == 7
    assert env.t == 0 and env.done == ()


def test_crane_budget_ties_and_failures():
    seen = []

    def evaluate(i):
        seen.append(i)
        return [10, 2, 10, None][i]

    assert select_crane_action([0, 1, 2, 3], evaluate, 3) == 0
    assert seen == [0, 3, 2]
    assert select_crane_action([0, 1, 2, 3], evaluate, 4) == 1


def test_paired_confirmation():
    z = [Forecast(0, 0, 200), Forecast(0, 0, 100)]
    seen = []

    def evaluate(i, seed):
        seen.append((i, seed))
        return z[i]

    assert confirm_trip(1, z, evaluate, range(4)) == 1
    assert seen == [(i, s) for s in range(4) for i in (1, 0)]
    assert confirm_trip(1, z, evaluate, range(4), min_saving=101) == 0
    assert confirm_trip(1, z, lambda i, s: None, range(4)) == 0
    z[1] = Forecast(1, 0, 0)
    assert confirm_trip(1, z, evaluate, range(4)) == 0


@pytest.mark.parametrize("example", [crane_example, locomotive_example])
def test_reuse(example):
    result = example()
    assert result == example("reuse")
    if "objective" in result:
        assert result["objective"] == 29
    else:
        assert result["rule_ranks"] == {"close": 2, "far": 2}


def test_three_crane_walkthrough():
    result = three_crane_example()
    assert three_crane_example("original") == result
    assert result["rankings"] == [[1, 3], [2, 3]]
    assert result["actions"] == [1, 2, 3]
    trials = result["trials"]
    assert [(r["makespan"], r["tardiness"], r["cost"]) for r in trials] == [
        (32, 10, 52),
        (36, 4, 44),
        (32, 0, 32),
    ]
    assert result["chosen_task"] == 3
    winner = trials[2]
    assert winner["order"] == [3, 2, 1]
    assert winner["gap"] == 5
    assert positions(0, winner["path"]) == (8, 14, 22)
    assert positions(10, winner["path"]) == (0, 18, 30)


@pytest.mark.parametrize("example", [crane_example, locomotive_example, three_crane_example])
def test_hybrid(example):
    pytest.importorskip("ssr_kernels")
    assert example() == example("hybrid")


def test_native_windows_and_filling_forecast():
    native = pytest.importorskip("ssr_kernels")
    for origin, end in [(0, 5), (6, 1), (2, 2)]:
        args = (((1.0, 4.0, "junction"),), origin, end, 0.0, 0.5, 0.0, 8.0, 1e-9)
        assert Kernels("hybrid").windows(*args) == Kernels().windows(*args)
    taps = [(0.0, 0, 0.0, 20.0, 0.0, 2.0, [0, 1])]
    assert native.fillings(taps, [0.0, 0.0], 10.0, 0.0, 0.0, 0.0, 0.0) == [(0.0, 0, 0), (5.0, 1, 0)]


def test_failed_crane_placement_has_infinite_cost():
    assert select_crane_action([1, 0], lambda i: [None, 5][i]) == 1
