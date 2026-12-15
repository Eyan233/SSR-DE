# SSR-DE

**Discovering and Exploiting Soft Scheduling Rules for Online Multi-Agent Transportation Problems**

A soft scheduling rule returns a ranked list. A scheduler can choose a lower-ranked
action when a short simulation predicts a better outcome. The library and the
scorer stay fixed during online dispatch.

This research package contains the decision loop, shared-library
retention criterion, ranking features, policy updates, action selection routines,
optional Rust kernels and two small synthetic examples. The examples demonstrate
the method. They cannot reproduce the industrial tables without the restricted
simulators, cases, learned rules and checkpoints.

The paper studies overhead crane scheduling (MAPD-NC) and locomotive scheduling
(MAPD-CC). The examples use the same decision interface on synthetic inputs.
See [the notation and implementation guide](REPRODUCIBILITY.md) for the scope of each example.

## 3D scheduling simulator

[Open the dashboard guide](dashboard/README.md) for the bilingual simulator.
On Windows, run `dashboard/start.cmd` with Python, NumPy and Node.js installed.
On other systems, run `npm ci` and `npm start` inside `dashboard/` after installing
the Python dependencies. Choose a synthetic case and compare four solvers with
synchronized 3D playback, events, trajectories and Gantt charts.

## Quick start

Use Python 3.10 or newer in a fresh virtual environment. Run these commands from
the directory containing this file.

```sh
python -m pip install ".[test]"
python -m ssr_de --domain both
python -m ssr_de --implementation reuse
python -m pytest -q
```

The examples run locally without API keys or an optimizer license. Each prints
one JSON record. Look for a crane objective of 29 and a locomotive selection at
index 2 with rank 2 under both rules. Neither rule puts that trip first.

## Reuse-Based Hybrid Evaluation

With Rust, Cargo and a compatible C toolchain installed, run the following from
the source root. The build uses the locked dependencies and places the extension
beside this README for the active Python interpreter.

```sh
python native/build.py
python -m ssr_de --implementation hybrid
python -m pytest -q
```

The Python-only installation skips the native tests. The source archive includes
the Rust project. Installing just the Python wheel does not build native code.

## Read the code

- [Rule representation and dispatch](ssr_de/core.py) defines the public API.
- [LLM-Assisted Rule Discovery](ssr_de/discovery.py) evaluates proposals and retains rules.
  [Prompt construction](ssr_de/prompts.py) illustrates a bounded parameter search.
- [Rule support and scoring](ssr_de/scoring.py) implements the network and its update.
- [Learning- and Lookahead-Guided Rule Exploitation](ssr_de/lookahead.py) implements screening and paired trip confirmation.
- [Reuse-Based Hybrid Evaluation](ssr_de/acceleration.py) reuses results and calls Rust for repeated checks.
- [Worked cases](ssr_de/demo.py) shows the simulator callbacks.
- [Paper mapping and experimental scope](REPRODUCIBILITY.md) explains the notation,
  examples and implementation variants.

## Distribution

No public redistribution license has been
granted. Confirm the code license and third-party permissions before publishing.
See [security and privacy](SECURITY.md) and [contributing](CONTRIBUTING.md).
