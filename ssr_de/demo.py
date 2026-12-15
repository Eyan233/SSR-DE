"""Small synthetic transport cases. No external data or model service is used."""

from contextlib import contextmanager
from copy import copy
from dataclasses import dataclass

import numpy as np

from .acceleration import ReuseBasedHybridEvaluation
from .core import (
    CandidateAction,
    Environment,
    RuleLibrary,
    Selector,
    SoftSchedulingRule,
    run_episode,
)
from .crane_rules import EDDEarliestEnd, FIFONearest, WeightedCompletion
from .discovery import discover_rules
from .lookahead import Forecast, select_crane_action, select_locomotive_action
from .scoring import Adam, init_params, rule_features, score_actions, softmax, train_group


@dataclass(frozen=True)
class Task:
    announcement: int
    release: int
    pickup: int
    delivery: int
    due_time: int


@dataclass(frozen=True)
class ObservedState:
    t: float
    announced_tasks: tuple
    physical_state: tuple
    commitments: tuple

    @property
    def known(self):
        return tuple(j for j in self.announced_tasks if j not in self.commitments)

    @property
    def free(self):
        return range(len(self.physical_state))


class CraneCase(Environment):
    """Two cranes on one runway. Only one crane moves at a time in this example."""

    def __init__(self, tasks):
        self.blocks = tuple(tasks)
        self.release = tuple(task.release for task in tasks)
        self.t = self.tardiness = 0
        self.positions = (0, 12)
        self.done = ()
        self.kernels = ReuseBasedHybridEvaluation()

    @contextmanager
    def acceleration(self, selector, implementation):
        previous = self.kernels
        self.kernels = ReuseBasedHybridEvaluation(implementation)
        try:
            yield
        finally:
            self.kernels = previous

    def next_event(self):
        if len(self.done) == len(self.blocks):
            return None
        self.t = max(
            self.t,
            min(task.announcement for j, task in enumerate(self.blocks) if j not in self.done),
        )
        announced = tuple(j for j, task in enumerate(self.blocks) if task.announcement <= self.t)
        return ObservedState(self.t, announced, self.positions, self.done)

    def candidates_of(self, j):
        task = self.blocks[j]
        for crane, x in enumerate(self.positions):
            other = self.positions[1 - crane]
            path = (x, task.pickup, task.delivery)
            if not any(
                self.kernels.conflict(
                    ((0, a), (1, b)), ((0, other), (1, other)), crane == 0, 1.0, 0.0, 1.0, True
                )
                for a, b in zip(path, path[1:])
            ):
                yield crane

    def trial(self, j, crane):
        task = self.blocks[j]
        empty = abs(self.positions[crane] - task.pickup)
        start = max(self.t + empty, task.release)
        end = start + abs(task.delivery - task.pickup) + 2
        return start, end, max(0, end - task.due_time), empty

    def execute(self, action):
        j, crane = action.operations, action.agent
        if (
            j in self.done
            or self.blocks[j].announcement > self.t
            or crane not in self.candidates_of(j)
        ):
            return False
        _, self.t, late, _ = self.trial(j, crane)
        self.tardiness += late
        self.positions = tuple(
            self.blocks[j].delivery if i == crane else x for i, x in enumerate(self.positions)
        )
        self.done += (j,)
        return True

    def no_candidates(self, state):
        raise ValueError("Synthetic case has no feasible assignment")

    def result(self):
        return {"objective": self.t + 2 * self.tardiness, "tasks": len(self.done)}

    def rollout(self, state, action):
        trial = copy(self)
        if not trial.execute(action):
            return None
        while True:
            # Freeze J_t during a rollout, including when the simulated clock advances.
            visible = ObservedState(trial.t, state.announced_tasks, trial.positions, trial.done)
            if not visible.known:
                return trial.result()["objective"]
            moves = FIFONearest().propose(trial, visible)
            if not moves or not trial.execute(moves[0]):
                return None


class CraneSelector(Selector):
    def __init__(self, library, parameters, rng=None):
        self.library, self.parameters, self.rng = library, parameters, rng
        self.samples = []

    def select(self, env, state, actions):
        physical = [[(a.info["end"] - state.t) / 10, a.info["slack"] / 10] for a in actions]
        features = np.column_stack((physical, rule_features(self.library, actions)))
        scores, _ = score_actions(self.parameters, features)
        if self.rng is not None:
            index = int(self.rng.choice(len(actions), p=softmax(scores)))
            self.samples.append((features, index))
            return index
        return select_crane_action(scores, lambda i: env.rollout(state, actions[i]))


def crane_example(mode="original"):
    cases = [
        (Task(0, 0, 1, 4, 18), Task(0, 2, 3, 5, 7), Task(5, 5, 10, 7, 14)),
        (Task(0, 1, 8, 9, 12), Task(0, 3, 4, 2, 8), Task(1, 1, 7, 8, 19)),
    ]

    def evaluate(rule, tasks):
        result, _ = run_episode(
            CraneCase(tasks), RuleLibrary([rule]), Selector(), implementation=mode
        )
        return result["objective"]

    # Reviewed, deterministic proposals replace an external generator in the demo.
    proposals = iter([EDDEarliestEnd(), WeightedCompletion()])
    library, history = discover_rules(
        [FIFONearest()], cases, evaluate, lambda _: next(proposals), 2
    )
    parameters = init_params(len(library.rules) + 4, seed=1)
    optimizer = Adam(parameters, lr=0.02)
    rng = np.random.default_rng(2)
    for tasks in cases:
        group = []
        for _ in range(6):
            selector = CraneSelector(library, parameters, rng)
            result, _ = run_episode(CraneCase(tasks), library, selector, implementation=mode)
            group.append((result["objective"], selector.samples))
        train_group(parameters, optimizer, group)
    test = (Task(0, 0, 2, 3, 20), Task(0, 1, 4, 6, 9), Task(4, 6, 9, 8, 18), Task(9, 10, 3, 1, 21))
    result, trace = run_episode(
        CraneCase(test), library, CraneSelector(library, parameters), implementation=mode
    )
    return {
        "rules": [r.name for r in library.rules],
        "rounds": len(history),
        "objective": result["objective"],
        "decisions": [d.as_dict() for d in trace],
    }


class TripRule(SoftSchedulingRule):
    def __init__(self, name, order):
        super().__init__()
        self.name, self.order = name, order

    def propose(self, env, state):
        return [
            CandidateAction(0, (("pick", 0), ("drop", site)))
            for site in self.order
            if site in state.announced_tasks
        ]


def locomotive_example(mode="original"):
    """One event with three distinct trips and a reserved junction."""
    kernels = ReuseBasedHybridEvaluation(mode)
    state = ObservedState(0, (4, 6, 8), (0,), (("junction", 2, 4),))
    library = RuleLibrary([TripRule("close", (4, 6)), TripRule("far", (8, 6))], candidate_limit=12)
    actions = library.candidates(None, state)

    def forecast(action, delay=0):
        destination = action.operations[-1][1]
        times = kernels.windows(
            ((2, 3, "junction"),), 0.0, destination, 0.0, 0.5, 0.0, destination, 1e-9
        )
        wait = max(
            (
                end - enter
                for key, enter, leave in times
                for occupied, start, end in state.commitments
                if key == occupied and leave > start and enter < end
            ),
            default=0,
        )
        # Synthetic service cost with an outstanding demand at site 6.
        return Forecast(0, 0, 30 * (destination + wait + delay) + 120 * abs(destination - 6))

    def rank(candidates, forecasts):
        # A transparent score for this fixture. No industrial weights are shipped.
        return [-f.operating_cost for f in forecasts]

    index = select_locomotive_action(
        actions, forecast, rank, lambda i, delay: forecast(actions[i], delay), range(4)
    )
    chosen = actions[index]
    return {
        "candidate_count": len(actions),
        "selected_index": index,
        "rule_ranks": chosen.rule_ranks,
        "operating_cost": forecast(chosen).operating_cost,
    }
