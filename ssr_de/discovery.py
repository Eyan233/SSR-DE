"""LLM-Assisted Rule Discovery (Section 4.2). Evaluate proposed rules with Eqs. 12 and 13."""

from dataclasses import dataclass
from math import isfinite
from statistics import mean

from .core import RuleLibrary


@dataclass(frozen=True)
class Feedback:
    """Aggregate evidence that may be used to revise a rule offline."""

    feasible: bool
    mean_cost: float | None
    library_cost: float
    retained: bool


def library_cost(rows):
    """D(R), the mean of the per-case best costs."""
    if not rows or not rows[0]:
        raise ValueError("Need a nonempty library and training set")
    return mean(min(column) for column in zip(*rows, strict=True))


def discover_rules(
    seeds, cases, evaluate, propose, rounds, *, epsilon_M=0.0, epsilon_D=0.0, candidate_limit=16
):
    """Algorithm S1, shared-library variant.

    evaluate(rule, case) returns cost or None for infeasibility. propose(history)
    supplies a new, reviewed rule. No generated source is evaluated here.
    Use a separate simulator instance for each evaluation.
    """
    cases, rules = tuple(cases), list(seeds)
    names = {r.name for r in rules}
    if len(names) != len(rules) or rounds < 0 or epsilon_M < 0 or not 0 <= epsilon_D < 1:
        raise ValueError("Check rule names, round count and retention thresholds")

    def costs(rule):
        values = [evaluate(rule, case) for case in cases]
        if any(x is None or not isfinite(x) for x in values):
            return None
        return values

    rows = [costs(rule) for rule in rules]
    if None in rows:
        raise ValueError("A seed failed the feasibility check")
    current = library_cost(rows)
    history = []
    for _ in range(rounds):
        rule = propose(tuple(history))
        if rule.name in names:
            raise ValueError("Each retained rule needs a distinct name")
        row = costs(rule)
        if row is None:
            history.append(Feedback(False, None, current, False))
            continue
        updated = library_cost(rows + [row])
        retain = mean(row) < min(map(mean, rows)) - epsilon_M or updated < (1 - epsilon_D) * current
        if retain:
            names.add(rule.name)
            rules.append(rule)
            rows.append(row)
            current = updated
        history.append(Feedback(True, mean(row), current, retain))
    return RuleLibrary(rules, candidate_limit=candidate_limit), history
