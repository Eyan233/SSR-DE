"""Short-horizon lookahead (Section 4.3). Screen crane actions or rank locomotive trips."""

from math import isfinite
from typing import NamedTuple

import numpy as np


def shortlist_actions(scores, budget=4):
    """Reserve one rollout for the reference action a_0."""
    if budget < 1 or not len(scores):
        raise ValueError("A reference action and a positive budget are required")
    order = np.argsort(-np.asarray(scores))
    return [0] + [int(i) for i in order if i != 0][: budget - 1]


def select_crane_action(scores, rollout, budget=4, min_save=0.0):
    """Algorithm S3. rollout(index) evaluates a visible-task continuation on a copy."""
    selected = shortlist_actions(scores, budget)
    if len(selected) == 1:
        return 0
    costs = {i: rollout(i) for i in selected}
    if costs[0] is None or not isfinite(costs[0]):
        costs[0] = float("inf")
    valid = [i for i in selected[1:] if costs[i] is not None and isfinite(costs[i])]
    if not valid:
        return 0
    best = min(valid, key=costs.get)
    return best if costs[best] < costs[0] * (1 - min_save) else 0


class Forecast(NamedTuple):
    """Locomotive rollout z_t(a) = (v, g, c)."""

    violations: int
    shortages: int
    operating_cost: float


def valid(forecast):
    return forecast is not None and all(map(isfinite, forecast))


def confirm_trip(index, forecasts, paired_rollout, scenarios, *, gap_cost=3000.0, min_saving=100.0):
    """Algorithm S4. Compare on the same scenarios. Keep a_0 on a failed comparison."""
    if index == 0:
        return 0
    mine, base = forecasts[index], forecasts[0]
    if not valid(mine) or (valid(base) and mine[:2] > base[:2]):
        return 0
    spared = saved = 0.0
    count = 0
    for scenario in scenarios:
        a = paired_rollout(index, scenario)
        b = paired_rollout(0, scenario)
        if not valid(a) or not valid(b):
            return 0
        spared += b[0] - a[0]
        saved += (b[2] + gap_cost * b[1]) - (a[2] + gap_cost * a[1])
        count += 1
    if not count:
        raise ValueError("Paired confirmation needs at least one scenario")
    return index if spared > 0 or (spared == 0 and saved / count >= min_saving) else 0


def select_locomotive_action(actions, forecast, rank, paired_rollout, scenarios):
    """Forecast all trips, rank once, and confirm the proposed switch."""
    if not actions:
        raise ValueError("Need a reference trip")
    if len(actions) == 1:
        return 0
    forecasts = [forecast(action) for action in actions]
    scores = rank(actions, forecasts)
    if len(scores) != len(actions):
        raise ValueError("Expected one score per trip")
    return confirm_trip(int(np.argmax(scores)), forecasts, paired_rollout, scenarios)
