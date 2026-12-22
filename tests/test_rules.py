from types import SimpleNamespace

import numpy as np
import pytest

from ssr_de import CandidateAction, DispatchLoop, Proposal, RuleLibrary, Selector, merge_actions
from ssr_de.crane_rules import EDDEarliestEnd, FIFONearest, WeightedCompletion
from ssr_de.discovery import discover_rules
from ssr_de.prompts import build_prompt, parse_rule
from ssr_de.scoring import group_advantages, init_params, rule_features, score_actions


def action(j, start=0):
    return CandidateAction(0, (j,), timing_hints={"start": start})


def test_merge_heads_ranks_hints_and_limit():
    a, b, c = action(1), action(2), action(3)
    rows = [[a, c, c], [b, action(3, 1), a]]
    names = ["a", "b"]
    merged = merge_actions(rows, names, 3)
    assert [x.key for x in merged] == [a.key, b.key, c.key]
    assert merged[-1].timing_hints == {"start": 0}
    assert merged[-1].rule_ranks == {"a": 2, "b": 2}
    assert not merged[-1].is_first_choice
    assert not a.rule_ranks
    assert not c.rule_ranks
    assert merge_actions([[c]], ["other"], 1)[0].rule_ranks == {"other": 1}
    assert merged[-1].rule_ranks == {"a": 2, "b": 2}
    small = merge_actions(rows, names, 1)
    assert len(small) == 1 and small[0].rule_ranks == {"a": 1, "b": 3}
    lib = RuleLibrary([SimpleNamespace(name=name) for name in names])
    np.testing.assert_allclose(
        rule_features(lib, merged), [[1, 1 / 3, 1, 0], [0, 1, 0.5, 0.5], [0.5, 0.5, 1, 1]]
    )
    assert merge_actions([[]], ["empty"], 2) == []


def test_decoder_fallback_records_the_executed_action():
    a = Proposal(agent="A", task=3)
    assert a.operations == 3
    candidates = merge_actions([[a, action(4)]], ["rule"], 2)

    class Second(Selector):
        def select(self, env, state, actions):
            return 1

    loop = DispatchLoop(SimpleNamespace(candidates=lambda *args: candidates), Second())
    assert loop.decide(SimpleNamespace(execute=lambda x: x.key == a.key), SimpleNamespace(t=9))
    record = loop.trace[0]
    event = record.as_dict()
    assert record.candidate_count == event["candidate_count"] == 2
    assert record.selected_index == record.chosen == 1
    assert record.executed_index == record.executed == 0
    assert (event["selected_index"], event["executed_index"]) == (1, 0)
    assert event["rule_ranks"] == {"rule": 1}


def test_discovery_keeps_complementary_rule_and_rejects_failure():
    values = {"fifo_nearest": [5, 6], "edd_earliest_end": [9, 4], "weighted_completion": [None, 1]}
    sequence = iter([EDDEarliestEnd(), WeightedCompletion()])
    library, history = discover_rules(
        [FIFONearest()], [0, 1], lambda r, j: values[r.name][j], lambda h: next(sequence), 2
    )
    assert len(library.rules) == 2
    assert history[0].library_cost == 4.5 and history[0].retained
    assert not history[1].feasible
    assert "fifo_nearest" not in build_prompt(history)


def test_prompt_response_is_data_only():
    rule = parse_rule('{"k":2, "w_empty":0.1, "w_end":1, "w_slack":0}', 3)
    assert rule.parameter_value("k") == 2
    for bad in [
        "print(1)",
        "{}",
        '{"k":0, "w_empty":0.1, "w_end":1, "w_slack":0}',
        '{"k":1, "w_empty":NaN, "w_end":1, "w_slack":0}',
    ]:
        with pytest.raises(ValueError):
            parse_rule(bad, 1)


def test_score_and_group_advantages():
    params = init_params(3)
    scores, _ = score_actions(params, np.ones((2, 3)))
    assert scores[0] - scores[1] == pytest.approx(params["beta"][0])
    assert group_advantages([2, 3])[0] > 0
    assert not group_advantages([2, 2]).any()
