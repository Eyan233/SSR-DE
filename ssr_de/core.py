"""Learning- and Lookahead-Guided Rule Exploitation in SSR-DE (Section 4.3).

Offline discovery supplies a library of executable soft scheduling rules. During
evaluation the library is fixed. Each rule ranks candidate actions at a decision
event. The selector compares candidates and the plant decoder commits a feasible
move. The trace records the action actually executed and its ranks under the rules.
"""

from __future__ import annotations

import time
from collections.abc import Hashable, Sequence
from dataclasses import dataclass, field
from typing import Any


@dataclass
class CandidateAction:
    """Action (i, omega, eta). A block ID can encode a full sequence of operations.

    Timing hints are optional. The first occurrence of a key supplies its hints.
    The third positional argument preserves the original simulator interface.
    """

    agent: Hashable
    operations: Hashable
    info: dict[str, Any] = field(default_factory=dict)
    timing_hints: dict[str, Any] = field(default_factory=dict, kw_only=True)

    @property
    def key(self):
        return (self.agent, self.operations)

    @property
    def rule_ranks(self):
        """One-based first positions. A missing rule has infinite rank."""
        return {name: index + 1 for name, index in self.info.get("_by", {}).items()}

    @property
    def is_first_choice(self):
        return 1 in self.rule_ranks.values()

    @property
    def task(self):
        """Legacy alias for the operation sequence."""
        return self.operations


class Proposal(CandidateAction):
    """Compatibility constructor for existing executable rules."""

    def __init__(self, agent, task, info=None, *, timing_hints=None):
        super().__init__(
            agent,
            task,
            {} if info is None else info,
            timing_hints={} if timing_hints is None else timing_hints,
        )


@dataclass
class RuleParameter:
    """One component of lambda_h, adjusted during offline learning."""

    value: float
    lo: float
    hi: float

    def set(self, v):
        self.value = min(self.hi, max(self.lo, float(v)))


Param = RuleParameter


class SoftSchedulingRule:
    """Soft scheduling rule mu_h(s_t; lambda_h) returning ranked list L_h (Eq. 8)."""

    name = "rule"

    def __init__(self, **params):
        self.params: dict[str, RuleParameter] = {}
        for k, v in params.items():
            self.params[k] = v if isinstance(v, RuleParameter) else RuleParameter(v, v, v)

    @property
    def parameters(self):
        return self.params

    def parameter_value(self, name):
        return self.parameters[name].value

    def p(self, k):
        return self.parameter_value(k)

    def propose(self, env, state) -> list[CandidateAction]:
        raise NotImplementedError

    def describe(self):
        return dict(
            name=self.name, params={k: [v.value, v.lo, v.hi] for k, v in self.params.items()}
        )


def merge_actions(ranked_lists, rule_names, candidate_limit):
    """Eq. (14), Algorithm S2. Merge heads first, then scan lists in order.

    Keep collecting support for retained keys even after reaching K. Work on
    copies so reusing a rule output cannot leak ranks between decision events.
    """
    from copy import copy
    from itertools import chain

    if candidate_limit < 1 or len(ranked_lists) != len(rule_names):
        raise ValueError("Use a positive K and one name per list")
    if len(set(rule_names)) != len(rule_names):
        raise ValueError("Rule names must be distinct for rank attribution")
    rows = list(zip(rule_names, ranked_lists))
    heads = ((name, 0, actions[0]) for name, actions in rows if actions)
    entries = ((name, j, a) for name, actions in rows for j, a in enumerate(actions))
    retained = {}
    for name, index, action in chain(heads, entries):
        key = action.key
        if key not in retained:
            if len(retained) >= candidate_limit:
                continue
            kept = copy(action)
            kept.info = dict(action.info, _by={})
            retained[key] = kept
        retained[key].info["_by"].setdefault(name, index)
    return list(retained.values())


class RuleLibrary:
    """Ordered library R. The default rule is first in the merge order."""

    def __init__(
        self, rules: Sequence[SoftSchedulingRule], default=0, n_max=None, *, candidate_limit=None
    ):
        if n_max is not None and candidate_limit is not None:
            raise ValueError("Specify candidate_limit only once")
        self.rules = list(rules)
        self.default = default
        self.candidate_limit = (
            (16 if n_max is None else n_max) if candidate_limit is None else candidate_limit
        )

    @property
    def n_max(self):
        return self.candidate_limit

    @n_max.setter
    def n_max(self, value):
        self.candidate_limit = value

    def candidates(self, env, state):
        lists = [rule.propose(env, state) for rule in self.rules]
        if not lists:
            return []
        order = [self.default] + [i for i in range(len(lists)) if i != self.default]
        return merge_actions(
            [lists[i] for i in order], [self.rules[i].name for i in order], self.candidate_limit
        )


class Selector:
    """Chooses one candidate at a decision event. The default selector takes the default action (index 0)."""

    def select(self, env, state, cands: list[CandidateAction]) -> int:
        return 0

    def observe(self, record):  # the execution effect of the decision, for learning selectors
        pass


class Environment:
    """A domain. `next_event` advances to the next decision event and returns its state (None when the episode ends);
    `execute` commits a proposal through the safe decoder and returns False when the decoder refuses it."""

    def next_event(self) -> Any | None:
        raise NotImplementedError

    def execute(self, proposal: CandidateAction) -> bool:
        raise NotImplementedError

    def result(self) -> dict[str, Any]:
        raise NotImplementedError


@dataclass
class Decision:
    t: float
    n_cands: int
    chosen: int
    executed: int  # First accepted move in decoder order, or -1 if none is feasible.
    by: dict[str, int]
    effect: dict[str, float]

    @property
    def candidate_count(self) -> int:
        """Size of the merged candidate list A_t (Eq. 14)."""
        return self.n_cands

    @property
    def selected_index(self) -> int:
        """Index of the preferred action, before decoding (Eq. 19)."""
        return self.chosen

    @property
    def executed_index(self) -> int:
        """Index of the dispatched action a_t, or -1 if no move was feasible."""
        return self.executed

    @property
    def rule_ranks(self):
        """One-based ranks of the dispatched action (Eq. 15)."""
        return {name: index + 1 for name, index in self.by.items()}

    def as_dict(self):
        """Public decision fields. Candidate indices start at zero for a_0."""
        return dict(
            time=self.t,
            candidate_count=self.candidate_count,
            selected_index=self.selected_index,
            executed_index=self.executed_index,
            rule_ranks=self.rule_ranks,
            effect=self.effect,
        )


class DispatchLoop:
    """Algorithm 1. Try the preferred action, then the remaining actions in merge order."""

    def __init__(self, library: RuleLibrary, selector: Selector, record: bool = True):
        self.library, self.selector, self.record = library, selector, record
        self.trace: list[Decision] = []
        self.decision_count = 0
        self.decide_s = 0.0

    def decide(self, env, state) -> bool:
        d0 = time.perf_counter()
        cands = self.library.candidates(env, state)
        if not cands:
            self.decide_s += time.perf_counter() - d0
            return False
        i = self.selector.select(env, state, cands)
        if not 0 <= i < len(cands):
            raise IndexError("Invalid action index")
        if i != 0 and hasattr(
            env, "screen"
        ):  # the domain's safety layer may send a deviation back to the default action
            i = env.screen(state, cands, i)
        self.decide_s += time.perf_counter() - d0
        executed = -1
        # the choice, else the default action, else the rest in merged candidate order (as the rule itself would try
        # its next trip when one cannot be committed)
        for j in [i] + [k for k in range(len(cands)) if k != i]:
            if env.execute(cands[j]):
                executed = j
                break
        effect = env.last_effect() if executed >= 0 and hasattr(env, "last_effect") else {}
        rec = Decision(
            getattr(state, "t", 0.0),
            len(cands),
            i,
            executed,
            dict(cands[executed].info.get("_by", {})) if executed >= 0 else {},
            effect,
        )
        self.decision_count += 1
        self.selector.observe(rec)
        if self.record:
            self.trace.append(rec)
        return executed >= 0


def run_episode(
    env: Environment,
    library: RuleLibrary,
    selector: Selector,
    record: bool = True,
    *,
    implementation: str = "original",
):
    """Run one episode with optional Reuse-Based Hybrid Evaluation (Section 4.4).

    The original path has no accelerator dependency. Reuse and hybrid are opt-in for the
    supported transport environments. Run concurrent episodes in separate processes.
    """
    if implementation == "original":
        return _run_episode(env, library, selector, record)
    if implementation not in ("reuse", "hybrid"):
        raise ValueError("implementation must be 'original', 'reuse' or 'hybrid'")
    if not hasattr(env, "acceleration"):
        raise TypeError("An acceleration adapter is required, as in CraneEnv and RailEnv")
    with env.acceleration(selector, implementation):
        return _run_episode(env, library, selector, record)


def _run_episode(env: Environment, library: RuleLibrary, selector: Selector, record: bool):
    """One pass of the decision loop over an episode; returns the domain result plus the decision trace.
    An environment whose simulator calls the dispatcher itself (rail) implements `drive(loop)`; otherwise the loop
    pulls decision events with `next_event` (crane)."""
    loop = DispatchLoop(library, selector, record)
    t0 = time.perf_counter()
    if hasattr(env, "drive"):
        env.drive(loop)
    else:
        while True:
            state = env.next_event()
            if state is None:
                break
            if not loop.decide(env, state):
                env.no_candidates(state)
    res = env.result()
    res.update(
        decisions=loop.decision_count, wall_s=time.perf_counter() - t0, decide_s=loop.decide_s
    )
    return res, loop.trace


def rule_usage(trace: list[Decision]) -> dict[str, Any]:
    """Execution-effect feedback on the library: how often each rule's proposal was executed, at which rank, and how
    often the selector's choice was refused (fell back to the default)."""
    use: dict[str, dict[str, float]] = {}
    for d in trace:
        for name, rank in d.rule_ranks.items():
            u = use.setdefault(name, dict(executed=0, top=0))
            u["executed"] += 1
            u["top"] += rank == 1
    n = max(1, len(trace))
    return dict(
        rules=use, decisions=len(trace), refused=sum(d.executed_index != d.selected_index for d in trace) / n
    )
