# From the paper to the implementation

## SSR Discovery and Exploitation (SSR-DE)

- **LLM-Assisted Rule Discovery** (Section 4.2, Algorithm S1). `discover_rules` evaluates rules on learning cases. The synthetic example uses reviewed proposals.
- **Learning- and Lookahead-Guided Rule Exploitation** (Section 4.3, Algorithms 1 and S2–S4). The scorer screens crane assignments or ranks locomotive trips. The decoder can reject the preferred action and try the remaining candidates.
- **Reuse-Based Hybrid Evaluation** (Sections 4.4 and S2.4). `ReuseBasedHybridEvaluation` in `ssr_de.acceleration` implements the evaluation options for the examples.

## Notation

| Paper | Python interface | Meaning |
| --- | --- | --- |
| Eq. (1), s_t = (J_t, Z_t, B_t) | `ssr_de.demo.ObservedState` fields `announced_tasks`, `physical_state`, `commitments` | Only information available by event time t |
| Eq. (8), μ_h, λ_h, L_h | `SoftSchedulingRule.propose(env, state)`, `parameters` | Executable logic, bounded parameters and ordered output |
| (i, ω, η) | `CandidateAction(agent=..., operations=..., timing_hints=...)` | Agent, ordered operations and optional timing hints |
| Eqs. (12–13), M and D, Algorithm S1 | `discover_rules`, `Feedback.mean_cost`, `library_cost` | Mean rule cost and mean per-case minimum |
| Eq. (14), R, K, A_t, Algorithm S2 | `RuleLibrary.rules`, `candidate_limit`, `merge_actions` | Heads first, then full lists, up to K distinct keys |
| Eq. (15), r_h, u_h, p | `rule_ranks`, `rule_features` | First rank, reciprocal rank and fraction of supporting rules |
| Eqs. (16–17), θ | `score_actions`, `train_group` | Parameter keys W, b, w, c, beta |
| Eqs. (18–19), Algorithm S3 | `shortlist_actions`, `select_crane_action` | Evaluate the reference and shortlisted alternatives |
| Algorithm S4, z_t(a) = (v, g, c) | `Forecast(violations, shortages, operating_cost)` | Missed fillings plus violations, supply gaps, cost |
| Algorithm S4 | `select_locomotive_action`, `confirm_trip` | Rank forecasts, then compare paired scenarios |
| Eq. (19), preferred action â_t | `Decision.selected_index` | Index selected before the safe decoder runs |
| Eqs. (7), (9), dispatched action a_t | `Decision.executed_index` | Index accepted by the decoder, or −1 if no action was committed |
| Eq. (14), size of A_t | `Decision.candidate_count` | Number of distinct candidate actions after merging and truncation |
| Algorithm 1 | `DispatchLoop.decide`, `Environment.execute` | Select, check feasibility, commit or try the next candidate |

An action key consists of the agent and operations. A crane block ID stands for
the operations of that block. A locomotive trip uses an immutable tuple of ordered
stops. Two equal keys retain the timing hints of the first occurrence. Give each
rule a unique name. The reference is the first merged move, at **index 0**.
Within a rule, **rank 1** means first. An absent rule contributes zero support.
Use `Decision.as_dict()` for analysis. An executed index of -1 means no move was
committed. To measure non-first choices, exclude uncommitted events, then count
executed actions with no 1 in their rule ranks.

## What runs

1. The synthetic crane example evaluates reviewed rules on two learning cases,
   trains a small scorer, and executes a separate four-task case. It uses two
   cranes and serial movements. The decoder checks release times and separation.
   Rollouts simulate only tasks announced at the decision event. The partial
   objective is makespan plus twice total tardiness.
2. The locomotive example evaluates three trips at one event. It uses a synthetic
   junction reservation, a cost-based ranking callback and four paired delays.
   It illustrates the confirmation criterion. The industrial ranking model,
   network layout and 120-minute plant simulator are excluded.
3. Original recomputes the example checks. Reuse caches pure calculations
   within a case. Reuse + Hybrid (CLI `hybrid`) calls the compiled kernels with
   the same cache policy. The Rust module also includes the filling forecast
   tested separately. The example timings have no industrial interpretation.

## Experimental protocol

Table 4 compares six baselines on 48 crane cases and 64 locomotive cases.
The crane cases combine four bays, six nested task prefixes and two notice
windows. Paired tests use one observation per bay for cranes and one per case
for locomotives. For rail, the loss penalty is 100,000 CNY per load during
training and 10,000 CNY when evaluating the recorded schedules.

The main comparison averages five runs per stochastic method and case.
Section S4.5 uses ten seeds on the same cases, including those first five.
The separate seed-level analysis measures training variability with the
test cases and rule libraries fixed. Deterministic methods run once per case.

## Timing labels

The CLI illustrates the three strategies in Table 3. Tables S8 and S9 also
include a reference implementation. The last column identifies the timing
fields in the supplementary material.

| Paper label | Synthetic CLI | Industrial timing.csv prefix |
| --- | --- | --- |
| Original | `original` | `original` |
| Reuse | `reuse` | `reuse` |
| Reference hybrid (Tables S8 and S9) | No separate demo | `hybrid` |
| Reuse + Hybrid | `hybrid` | `generated` |

The two industrial hybrid implementations differ in their compiled routines.
Both use the same result reuse strategy. The synthetic CLI does not load the
industrial routines or reproduce their timings.

## Replacing the examples

Provide an environment that supplies event states, evaluates actions on isolated
copies and commits moves through a domain-specific safe decoder. A failed execution
must leave the state unchanged. Implement `no_candidates(state)` to advance to a new
event if all choices fail. Simulation-driven environments can implement `drive(loop)`.
Keep private data and adapters outside this source tree.

For discovery, pass `discover_rules` a case evaluator and a function returning a
reviewed rule for each round. A failed evaluation returns `None`. The supplied
`build_prompt` and `parse_rule` constrain proposals to the parameters of one
reviewed rule. The paper also searches executable logic. This package never
executes arbitrary generated code and contains no provider client or model logs.

In the paper K is 16 for cranes and 12 for locomotives. Crane screening reserves
one of four rollouts for the reference. On rail, the confirmation rule accepts
a reduction in total violations or, on a tie, a mean saving of at least 100
after charging 3,000 per shortage. Each pair must use identical scenario draws.
The scorer has 32 hidden units and an initial reference bias of 1.5. The small
examples use fewer updates and simpler features than the industrial experiments.
