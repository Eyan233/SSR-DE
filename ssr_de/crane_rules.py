"""Seed soft rules for the crane bay (hand-written; the LLM extends and rewrites the library).

Each rule returns (crane, block) proposals for the free cranes in its order of preference; estimates come from the
environment's what-if placement (env.trial), so a rule never has to model crane conflicts itself.
Decision categories: task assignment (which crane serves which block), timing (serve a block known ahead of its
release now, or keep the crane for a more urgent one), chain continuity is inside a block.
"""

from __future__ import annotations

from ssr_de import CandidateAction, RuleParameter, SoftSchedulingRule


def known_pairs(env, state, k):
    """The first k known blocks by release, each with its free candidate cranes."""
    blocks = sorted(state.known, key=lambda b: (env.release[b], b))[:k]
    return [(b, c) for b in blocks for c in env.candidates_of(b) if c in state.free]


def estimate(env, b, c):
    start, end, tard, empty = env.trial(b, c)
    return CandidateAction(
        c,
        b,
        dict(
            start=start,
            end=end,
            tardiness=tard,
            empty=empty,
            release=env.release[b],
            due=env.blocks[b].due_time,
            slack=env.blocks[b].due_time - end,
        ),
    )


class FIFONearest(SoftSchedulingRule):
    """Plant practice: the earliest released block, served by the nearest free crane."""

    name = "fifo_nearest"

    def __init__(self, k=8):
        super().__init__(k=RuleParameter(k, 1, 32))

    def propose(self, env, state):
        out = [
            estimate(env, b, c) for b, c in known_pairs(env, state, int(self.parameter_value("k")))
        ]
        return sorted(out, key=lambda p: (p.info["release"], p.info["empty"]))


class EDDEarliestEnd(SoftSchedulingRule):
    """Earliest due date first; among cranes, the one that finishes the block earliest."""

    name = "edd_earliest_end"

    def __init__(self, k=8):
        super().__init__(k=RuleParameter(k, 1, 32))

    def propose(self, env, state):
        out = [
            estimate(env, b, c) for b, c in known_pairs(env, state, int(self.parameter_value("k")))
        ]
        return sorted(out, key=lambda p: (p.info["due"], p.info["end"]))


class WeightedCompletion(SoftSchedulingRule):
    """Composite urgency: tardiness + w_end x completion + w_empty x empty travel; bounded weights, tuned by feedback."""

    name = "weighted_completion"

    def __init__(self, k=8, w_end=0.5, w_empty=0.01, w_slack=0.0):
        super().__init__(
            k=RuleParameter(k, 1, 32),
            w_end=RuleParameter(w_end, 0.0, 2.0),
            w_empty=RuleParameter(w_empty, 0.0, 0.2),
            w_slack=RuleParameter(w_slack, 0.0, 1.0),
        )

    def propose(self, env, state):
        out = [
            estimate(env, b, c) for b, c in known_pairs(env, state, int(self.parameter_value("k")))
        ]

        def score(p):
            return (
                2 * p.info["tardiness"]
                + self.parameter_value("w_end") * (p.info["end"] - env.t)
                + self.parameter_value("w_empty") * p.info["empty"]
                - self.parameter_value("w_slack") * min(0.0, p.info["slack"])
            )

        return sorted(out, key=score)


def seed_library(candidate_limit=16):
    from ssr_de import RuleLibrary

    return RuleLibrary(
        [FIFONearest(), EDDEarliestEnd(), WeightedCompletion()],
        default=0,
        candidate_limit=candidate_limit,
    )
