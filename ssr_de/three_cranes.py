"""Synthetic event behind the Figure 4 animation. Run python -m ssr_de.three_cranes.

Three cranes share a runway. C1 and C3 have committed moves with no delay.
Only C2 is free for the next three tasks. Travel takes one time unit per unit
of distance. Each pickup and each delivery takes one additional time unit.
"""

import json

import numpy as np

from .acceleration import Kernels
from .core import CandidateAction, SoftSchedulingRule
from .discovery import discover_rules
from .lookahead import select_crane_action
from .scoring import Adam, init_params, rule_features, score_actions, train_group

# Positions, task endpoints and deadlines are all synthetic.
INITIAL = (8, 14, 22)
TASKS = ((14, 8), (20, 12), (12, 18))
TRAIN = ((22, 25, 19), (32, 17, 28), (17, 18, 13), (41, 16, 25))
DUE = (32, 22, 24)
GAP = 4


class Priority(SoftSchedulingRule):
    """Return the best two C2 assignments by distance or by deadline."""

    def __init__(self, name, by_due=False):
        super().__init__()
        self.name = name
        self.by_due = by_due

    def propose(self, env, state):
        x, remaining, deadlines = state
        distance = {j: abs(TASKS[j][0] - x) for j in remaining}
        order = sorted(
            remaining, key=deadlines.__getitem__ if self.by_due else distance.__getitem__
        )
        return [CandidateAction(1, j) for j in order[:2]]


def positions(t, path):
    """Positions along the three piecewise-linear paths at time t."""
    travel = min(8, max(0, t - 1))
    mid = np.interp(t, *zip(*path))
    return INITIAL[0] - travel, float(mid), INITIAL[2] + travel


def clearance(path, kernels):
    # The minimum distance over a linear interval occurs at one of its ends.
    times = sorted({0, 1, 9, 10} | {t for t, _ in path})
    gap = float("inf")
    for lo, hi in zip(times, times[1:]):
        tracks = [((lo, a), (hi, b)) for a, b in zip(positions(lo, path), positions(hi, path))]
        for left, right in zip(tracks, tracks[1:]):
            if kernels.conflict(left, right, True, GAP, lo, hi, True) is not None:
                raise ValueError("Crane separation violated")
            gap = min(gap, *(b - a for (_, a), (_, b) in zip(left, right)))
    return gap


def rollout(deadlines, first, follow, kernels):
    """Commit the first task on a copy, then complete the other visible tasks."""
    t, x, late = 0, INITIAL[1], 0
    pending = list(range(len(TASKS)))
    path, order = [(t, x)], []
    while pending:
        j = first if not order else follow.propose(None, (x, pending, deadlines))[0].operations
        pickup, drop = TASKS[j]
        start = t + abs(pickup - x)
        t = start + 2 + abs(drop - pickup)
        if start > path[-1][0]:
            path.append((start, pickup))
        path.extend(((start + 1, pickup), (t - 1, drop), (t, drop)))
        x = drop
        late += max(0, t - deadlines[j])
        pending.remove(j)
        order.append(j + 1)
    finish = max(10, t)  # the two outer cranes finish at t = 10
    return dict(
        order=order,
        path=path,
        gap=clearance(path, kernels),
        makespan=finish,
        tardiness=late,
        cost=finish + 2 * late,
    )


def example(mode="reuse"):
    kernels = Kernels(mode)
    near = Priority("nearest")
    # Reviewed proposals illustrate a redundant rule followed by a complementary one.
    proposals = iter([Priority("duplicate"), Priority("earliest_due", by_due=True)])

    def state(due):
        return INITIAL[1], tuple(range(len(TASKS))), due

    def evaluate(rule, due):
        first = rule.propose(None, state(due))[0].operations
        return rollout(due, first, rule, kernels)["cost"]

    lib, history = discover_rules([near], TRAIN, evaluate, lambda _: next(proposals), 2)
    training = [[evaluate(rule, due) for rule in lib.rules] for due in TRAIN]

    def features(due):
        actions = lib.candidates(None, state(due))
        timing = [
            [abs(INITIAL[1] - TASKS[a.operations][0]) / 6, due[a.operations] / 40] for a in actions
        ]
        return actions, np.column_stack((timing, rule_features(lib, actions)))

    params = init_params(6, seed=15)
    opt = Adam(params, lr=0.025)
    for due in TRAIN:
        actions, matrix = features(due)
        outcomes = [rollout(due, a.operations, near, kernels)["cost"] for a in actions]
        train_group(params, opt, [(v, [(matrix, i)]) for i, v in enumerate(outcomes)])

    actions, matrix = features(DUE)
    scores, _ = score_actions(params, matrix)
    trials = {}

    def simulate(i):
        trials[i] = rollout(DUE, actions[i].operations, near, kernels)
        return trials[i]["cost"]

    # Three distinct actions fit the four-rollout budget, including the reference.
    selected = select_crane_action(scores, simulate, budget=4)
    ranks = [[a.operations + 1 for a in r.propose(None, state(DUE))] for r in lib.rules]
    return dict(
        retained=[f.retained for f in history],
        training=training,
        rankings=ranks,
        actions=[a.operations + 1 for a in actions],
        trials=[trials[i] for i in range(len(actions))],
        chosen_task=actions[selected].operations + 1,
    )


if __name__ == "__main__":
    print(json.dumps(example(), indent=2))
