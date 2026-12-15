"""Event-based demonstration on disjoint crane zones or parallel rail lines.

Distances in metres, times in seconds. Service times include pick/drop movement.
Every assignment and motion segment in the UI comes from this simulation.
"""

from __future__ import annotations

from copy import copy
from dataclasses import dataclass
from functools import lru_cache
from math import ceil, dist
from random import Random

import numpy as np

from ssr_de.core import DispatchLoop, RuleLibrary, Selector, SoftSchedulingRule
from ssr_de.crane_rules import EDDEarliestEnd, FIFONearest
from ssr_de.lookahead import Forecast, select_crane_action, select_locomotive_action
from ssr_de.scoring import Adam, init_params, rule_features, score_actions, train_group

# Domain, agents, jobs per agent, arrival spacing, random seed
CASES = {
    "CR-01": ("crane", 4, 8, 54, 19),
    "CR-02": ("crane", 3, 8, 96, 73),
    "CR-03": ("crane", 4, 14, 35, 117),
    "RL-01": ("rail", 3, 8, 200, 23),
    "RL-02": ("rail", 2, 8, 490, 37),
    "RL-03": ("rail", 4, 12, 120, 42),
}
METHODS = ("ssr", "fifo", "edd", "spt")


@dataclass(frozen=True)
class Task:
    unit: int
    release: int
    due_time: int
    source: int
    target: int
    service: int


def tasks(rail, count, size, step, seed):
    rng = Random(seed)
    jobs = []
    for k in range(size):
        for i in range(count):
            release = max(0, (k - 3) * step + rng.randint(-step // 2, step // 2))
            due = release + (rng.randint(260, 1400) if rail else rng.randint(62, 300))
            first = 0 if rail or rng.random() < 0.70 else 3
            jobs.append(
                Task(
                    i,
                    release,
                    due,
                    first + rng.randrange(3),
                    3 - first + rng.randrange(3),
                    rng.randint(23, 37) if rail else rng.randint(9, 16),
                )
            )
    return sorted(jobs, key=lambda j: j.release)


class ShortestTime(SoftSchedulingRule):
    name = "spt"

    def propose(self, env, state):
        return sorted(FIFONearest().propose(env, state), key=lambda a: a.info["end"])


class Line:
    """One independent working zone. It has six stations, three per side."""

    def __init__(self, rail, unit, jobs):
        self.rail, self.unit, self.blocks = rail, unit, jobs
        self.release = [j.release for j in jobs]
        self.pending = [k for k, j in enumerate(jobs) if j.unit == unit]
        self.home = (2, 1, 0, 1)[unit]
        self.station = self.home
        self.t = 0
        self.free = (unit,)
        self.records = []

    def advance(self):
        self.t = max(self.t, min(self.release[k] for k in self.pending))
        self.known = [k for k in self.pending if self.release[k] <= self.t]

    def candidates_of(self, j):
        return self.free

    def point(self, station):
        if self.rail:
            return ((-420, -340, -260, 260, 340, 420)[station], 0)
        return ((station % 3 - 1) * 8, -8 if station < 3 else 8)

    def travel(self, a, b, loaded):
        d = dist(self.point(a), self.point(b))
        speed = (4.5 if loaded else 6.0) if self.rail else (0.65 if loaded else 0.95)
        return ceil(d / speed), round(d, 3)

    def motion(self, job, origin, now, delay=0):
        empty, d1 = self.travel(origin, job.source, False)
        full, d2 = self.travel(job.source, job.target, True)
        pick = now + empty
        depart = pick + job.service + delay
        drop = depart + full
        return pick, depart, drop, drop + job.service, d1, d2

    def trial(self, j, unit):
        job = self.blocks[j]
        pick, _, _, end, empty, _ = self.motion(job, self.station, self.t)
        return pick, end, max(0, end - job.due_time), empty

    def estimate(self, index, delay=0):
        # Fix the first candidate, then dispatch up to three other visible jobs by due time.
        rest = sorted((k for k in self.known if k != index), key=lambda k: self.blocks[k].due_time)
        position, time, late = self.station, self.t, 0
        for k in [index, *rest[:3]]:
            job = self.blocks[k]
            time = self.motion(job, position, time, delay)[3]
            late += max(0, time - job.due_time)
            position = job.target
        return time - self.t + 2 * late

    def execute(self, action):
        k = action.operations
        if action.agent != self.unit or k not in self.known:
            return False
        job = self.blocks[k]
        pick, depart, drop, end, empty, full = self.motion(job, self.station, self.t)
        self.records.append(
            dict(
                id=k + 1,
                unit=self.unit,
                origin=self.station,
                source=job.source,
                target=job.target,
                release=job.release,
                due=job.due_time,
                start=self.t,
                pick=pick,
                depart=depart,
                drop=drop,
                end=end,
                empty=empty,
                full=full,
            )
        )
        self.t, self.station = end, job.target
        self.pending.remove(k)
        return True


def library(method):
    rules = {"fifo": FIFONearest(), "edd": EDDEarliestEnd(), "spt": ShortestTime()}
    return RuleLibrary(list(rules.values()) if method == "ssr" else [rules[method]])


def features(line, rules, actions, forecasts):
    scale = 300 if line.rail else 60
    physical = [[(a.info["end"] - line.t) / scale, a.info["slack"] / scale] for a in actions]
    if line.rail:
        physical = [p + [cost / (10 * scale)] for p, cost in zip(physical, forecasts)]
    return np.column_stack((physical, rule_features(rules, actions)))


@lru_cache(maxsize=2)
def fit(rail):
    """Fit the scorer once on separate synthetic states, never on a displayed case."""
    rules = library("ssr")
    params = init_params(len(rules.rules) + 4 + int(rail), seed=15)
    opt = Adam(params, lr=0.025)
    for seed in range(200, 232):
        line = Line(rail, 0, tasks(rail, 1, 7, 10, seed))
        line.t = 40
        line.advance()
        actions = rules.candidates(line, line)
        costs = [line.estimate(a.operations) for a in actions]
        x = features(line, rules, actions, costs)
        train_group(params, opt, [(v, [(x, i)]) for i, v in enumerate(costs)])
    return params


class VisualSelector(Selector):
    def __init__(self, rules, params):
        self.rules, self.params = rules, params

    def select(self, env, state, cands):
        self.options = [{"id": a.operations + 1, "ranks": a.rule_ranks} for a in cands]
        if self.params is None or len(cands) == 1:
            return 0

        def evaluate(i):
            cost = env.estimate(cands[i].operations)
            self.options[i]["forecast"] = cost
            return cost

        def scores(costs):
            values, _ = score_actions(self.params, features(env, self.rules, cands, costs))
            for option, value in zip(self.options, values):
                option["score"] = round(float(value), 3)
            return values

        if not env.rail:
            return select_crane_action(scores([]), evaluate)
        # Shared delays model uncertainty in the loading time.
        indices = list(range(len(cands)))
        return select_locomotive_action(
            indices,
            lambda i: Forecast(0, 0, evaluate(i)),
            lambda _, forecasts: scores([f.operating_cost for f in forecasts]),
            lambda i, d: Forecast(0, 0, env.estimate(cands[i].operations, d)),
            (0, 1, 3, 5),
        )


def solve(case, method):
    domain, count, size, step, seed = CASES[case]
    rail = domain == "rail"
    jobs = tasks(rail, count, size, step, seed)
    rules = library(method)
    selector = VisualSelector(rules, fit(rail) if method == "ssr" else None)
    loop = DispatchLoop(rules, selector)
    records = []
    for unit in range(count):
        line = Line(rail, unit, jobs)
        while line.pending:
            line.advance()
            start = loop.decide_s
            # Freeze the event clock. The decoder advances the live line before tracing.
            if not loop.decide(line, copy(line)):
                raise RuntimeError("No feasible task on the working line")
            line.records[-1].update(
                ms=round((loop.decide_s - start) * 1000, 5),
                candidates=selector.options,
                decision=loop.trace[-1].as_dict(),
            )
        records.extend(line.records)
    records.sort(key=lambda r: (r["start"], r["unit"]))
    return dict(
        case=case,
        method=method,
        domain=domain,
        count=count,
        jobs=records,
        duration=max(r["end"] for r in records),
    )
