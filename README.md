# SSR-DE

**Discovering and Exploiting Soft Scheduling Rules for Online Multi-Agent Transportation Problems**

A soft scheduling rule returns a ranked list. A scheduler can choose a lower-ranked
action when a short simulation predicts a better outcome. The library and the
scorer stay fixed during online dispatch.

This anonymous research package contains the decision loop, shared-library
retention criterion, ranking features, policy updates, action selection routines,
optional Rust kernels and two small synthetic examples. The examples demonstrate
the method. They cannot reproduce the industrial tables without the restricted
simulators, cases, learned rules and checkpoints.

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

## Optional native acceleration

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
- [Offline discovery](ssr_de/discovery.py) evaluates proposals and retains rules.
  [Prompt construction](ssr_de/prompts.py) illustrates a bounded parameter search.
- [Rule support and scoring](ssr_de/scoring.py) implements the network and its update.
- [Lookahead](ssr_de/lookahead.py) implements screening and paired trip confirmation.
- [Worked cases](ssr_de/demo.py) shows the simulator callbacks.
- [Paper mapping and experimental scope](REPRODUCIBILITY.md) explains the notation,
  examples and implementation variants.

## Distribution

This is an anonymous review package. No public redistribution license has been
granted. Confirm the code license and third-party permissions before publishing.
See [security and privacy](SECURITY.md) and [contributing](CONTRIBUTING.md).
