"""Optional text interface for rule discovery on synthetic crane cases."""

import json
import math

from .crane_rules import WeightedCompletion


def build_prompt(history):
    """Serialize only aggregate feedback. No case files, names or simulator state."""
    summary = [
        [
            bool(row.feasible),
            None if row.mean_cost is None else float(row.mean_cost),
            float(row.library_cost),
            bool(row.retained),
        ]
        for row in history
    ]
    return (
        "Rank eligible crane assignments using announced tasks only. "
        "Minimize makespan plus twice total tardiness. "
        "Inspect the first k tasks by release. Sort by increasing "
        "2*tardiness + w_end*completion_time_from_now + w_empty*empty_travel "
        "+ w_slack*max(0, -slack). Leave feasibility checks to the decoder. "
        "Return only a JSON object with integer k in [1,32], "
        "w_end in [0,2], w_empty in [0,0.2], and w_slack in [0,1]. "
        "History [feasible, mean cost, best library cost per case averaged, retained]: "
        + json.dumps(summary, allow_nan=False)
    )


def parse_rule(response, round_index):
    """Restrict model output to the numerical parameters of one reviewed rule."""
    if not isinstance(response, str) or len(response) > 2048:
        raise ValueError("Expected a short JSON response")
    values = json.loads(response)
    bounds = WeightedCompletion().parameters
    if type(values) is not dict or values.keys() != bounds.keys() or type(values["k"]) is not int:
        raise ValueError("Expected the four fields specified in the prompt")
    for name, value in values.items():
        if (
            type(value) not in (int, float)
            or not bounds[name].lo <= value <= bounds[name].hi
            or not math.isfinite(value)
        ):
            raise ValueError(f"Invalid parameter {name}")
    rule = WeightedCompletion(**values)
    rule.name = f"weighted_completion_{int(round_index)}"
    return rule
