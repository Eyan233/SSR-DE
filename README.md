# SSR-DE

**Discovering and Exploiting Soft Scheduling Rules for Online Multi-Agent Transportation Problems**

[Preprint (PDF)](paper/SSR-DE.pdf) · [Supplementary material (PDF)](paper/SSR-DE-supplement.pdf)

![Figure 4 in motion. Three overhead cranes share a runway. C2 chooses task J3 even though both rules rank it second.](assets/SSR-DE_en.gif)

[Download the English video](assets/SSR-DE_en.mp4?raw=true) · 42 s · 1080p

In this [synthetic three-crane example](ssr_de/three_cranes.py), C1 and C3
already have assignments. C2 must choose which task to serve first. Choosing
J3 over J1 cuts total tardiness from 10 to 0 and keeps the makespan at 32.
Run `python -m ssr_de.three_cranes` to reproduce the comparison.

A soft scheduling rule returns a ranked list. A scheduler can choose a lower-ranked
action when a short simulation predicts a better outcome. The library and the
scorer stay fixed during online dispatch.

This package implements rule retention, candidate ranking, policy updates,
lookahead and optional Rust kernels. The quick-start examples illustrate
overhead crane scheduling (MAPD-NC) and locomotive scheduling (MAPD-CC).
The industrial simulators, cases, learned rules and checkpoints are private.
See the [implementation guide](REPRODUCIBILITY.md) for the paper notation,
evaluation protocol and scope of the examples.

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

No public redistribution license has been granted.
See [security and privacy](SECURITY.md) and [contributing](CONTRIBUTING.md).
