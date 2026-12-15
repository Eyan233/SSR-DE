"""Reuse-Based Hybrid Evaluation (Section 4.4). The examples use a per-episode cache."""

from functools import lru_cache
from importlib import import_module


def conflict(a, b, left, gap, lo, hi, first):
    """Separation check for two linear segments spanning the same interval."""
    if not first or any(len(p) != 2 or p[0][0] != lo or p[1][0] != hi for p in (a, b)):
        raise ValueError("The synthetic decoder expects two aligned endpoints")
    for (time, x), (_, y) in zip(a, b):
        if (y - x if left else x - y) + 1e-7 < gap:
            return time, time
    return None


def windows(stretches, r0, r1, near, far, start, duration, eps):
    """Track occupancy for a segment, including stationary and reverse trips."""
    span = r1 - r0
    output = []
    for low, high, resource in stretches:
        lower, upper = 0.0, 1.0
        if abs(span) < eps:
            if r0 + near >= high or r0 + far <= low:
                continue
        else:
            a = (high - r0 - near) / span
            b = (low - r0 - far) / span
            lower, upper = max(lower, min(a, b)), min(upper, max(a, b))
        if lower < upper:
            output.append((resource, start + duration * lower, start + duration * upper))
    return output


class ReuseBasedHybridEvaluation:
    """Compare Original, Reuse and Reuse + Hybrid on the same example inputs."""

    LABELS = {"original": "Original", "reuse": "Reuse", "hybrid": "Reuse + Hybrid"}

    def __init__(self, mode="original"):
        if mode not in self.LABELS:
            raise ValueError("Unknown implementation")
        self.implementation = mode
        self.label = self.LABELS[mode]
        check, track = conflict, windows
        if mode == "hybrid":
            try:
                native = import_module("ssr_kernels")
            except ModuleNotFoundError as exc:
                raise RuntimeError(
                    "Build the optional extension with python native/build.py"
                ) from exc
            check, track = native.conflict, native.windows
        if mode != "original":
            check = lru_cache(maxsize=512)(check)
            track = lru_cache(maxsize=512)(track)
        self.conflict = check
        self.windows = track


# Earlier releases imported this class as Kernels.
Kernels = ReuseBasedHybridEvaluation
