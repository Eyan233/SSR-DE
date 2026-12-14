# Development

Use a fresh environment and install the development extras.

```sh
python -m pip install ".[dev]"
ruff format --check ssr_de tests tools native/build.py
ruff check ssr_de tests tools native/build.py
python -m pytest -q
python tools/release.py
```

Preserve candidate ordering, first-occurrence hints and the distinction between
a one-based rule rank and a zero-based action index. Test algorithm changes on
synthetic cases. For native changes, build the extension and rerun the tests.

For any new source file, review its contents before updating both .gitignore
and the explicit list in tools/release.py. To create a new review package,
choose an unused output name.

```sh
python tools/release.py --output SSR-DE.zip
```

Review the printed SHA-256 and the archive contents. Never distribute the entire
working directory or a Git history as an anonymous artifact.
