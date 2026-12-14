"""Rule support, shared action scorer and group-relative policy learning."""

import math

import numpy as np

HIDDEN = 32
BETA0 = 1.5


def rule_features(library, cands, slots=None):
    names = [r.name for r in library.rules]
    out = np.zeros((len(cands), max(len(names), slots or 0) + 2))
    for j, p in enumerate(cands):
        by = p.rule_ranks
        for i, n in enumerate(names):
            if n in by:
                out[j, i] = 1.0 / by[n]
        out[j, -2] = len(by) / len(names)
        out[j, -1] = j / max(1, len(cands) - 1)
    return out


def init_params(d, seed=0):
    rng = np.random.default_rng(seed)
    return dict(
        W=rng.normal(0, 1 / math.sqrt(d), (HIDDEN, d)),
        b=np.zeros(HIDDEN),
        w=rng.normal(0, 0.01, HIDDEN),
        c=np.zeros(1),
        beta=np.array([BETA0]),
    )


def score_actions(P, X):
    H = np.tanh(X @ P["W"].T + P["b"])
    s = H @ P["w"] + P["c"][0]
    s[0] += P["beta"][0]
    return s, H


def softmax(s):
    e = np.exp(s - s.max())
    return e / e.sum()


def grad_logp(P, X, a):
    """Gradient of log pi(a | X) with respect to the parameters."""
    s, H = score_actions(P, X)
    pi = softmax(s)
    g = -pi
    g[a] += 1.0  # d logp / d s
    gw = H.T @ g
    gH = np.outer(g, P["w"]) * (1 - H**2)
    return dict(W=gH.T @ X, b=gH.sum(0), w=gw, c=np.array([g.sum()]), beta=np.array([g[0]]))


class Adam:
    def __init__(self, P, lr=3e-3):
        self.lr, self.t = lr, 0
        self.m = {k: np.zeros_like(v) for k, v in P.items()}
        self.v = {k: np.zeros_like(v) for k, v in P.items()}

    def step(self, P, G):  # ascent on G
        self.t += 1
        for k in P:
            self.m[k] = 0.9 * self.m[k] + 0.1 * G[k]
            self.v[k] = 0.999 * self.v[k] + 0.001 * G[k] ** 2
            mh, vh = self.m[k] / (1 - 0.9**self.t), self.v[k] / (1 - 0.999**self.t)
            P[k] = P[k] + self.lr * mh / (np.sqrt(vh) + 1e-8)


def group_advantages(costs):
    """Lower episode cost gives higher advantage within the same case."""
    costs = np.asarray(costs, dtype=float)
    if costs.ndim != 1 or not costs.size or not np.isfinite(costs).all():
        raise ValueError("Expected one finite cost per episode")
    return (costs.mean() - costs) / (costs.std() + 1e-6 * abs(costs.mean()) + 1e-9)


def train_group(parameters, optimizer, episodes):
    """Update the scorer on (cost, [(feature_matrix, sampled_index), ...]) pairs."""
    episodes = list(episodes)
    advantages = group_advantages([cost for cost, _ in episodes])
    gradients = {k: np.zeros_like(v) for k, v in parameters.items()}
    for (_, decisions), advantage in zip(episodes, advantages):
        for features, index in decisions:
            for key, value in grad_logp(parameters, features, index).items():
                gradients[key] += advantage * value / len(episodes)
    optimizer.step(parameters, gradients)
