"""Build a deterministic source archive from the reviewed text files only."""

import argparse
import hashlib
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
FILES = tuple(
    sorted(
        """
.gitattributes .gitignore .github/workflows/test.yml
README.md CONTRIBUTING.md SECURITY.md REPRODUCIBILITY.md pyproject.toml
native/Cargo.toml native/Cargo.lock native/build.py native/src/lib.rs
ssr_de/__init__.py ssr_de/__main__.py ssr_de/acceleration.py ssr_de/core.py
ssr_de/crane_rules.py ssr_de/demo.py ssr_de/discovery.py ssr_de/lookahead.py
ssr_de/prompts.py ssr_de/scoring.py ssr_de/three_cranes.py
tests/test_dispatch.py tests/test_rules.py tests/test_release.py tools/release.py
dashboard/__init__.py
dashboard/__main__.py
dashboard/simulation.py
dashboard/start.cmd
dashboard/README.md
dashboard/package.json
dashboard/package-lock.json
dashboard/test_motion.mjs
dashboard/public/index.html
dashboard/public/style.css
dashboard/src/app.js
dashboard/src/motion.js
dashboard/src/scene.js
dashboard/src/iron.js
tests/test_dashboard.py
""".split()
    )
)

CHECKS = {
    "local path": r"(?i)(?:\b[a-z]:[\\/]|/(?:users|home|mnt|volumes)/|\\\\[a-z\d.-]+\\)",
    "email": r"(?i)[\w.+%-]+@[\w.-]+\.[a-z]{2,}",
    "network address": r"(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?![\w.])",
    "personal number": r"(?<![\w.])\d{11,18}(?![\w.])",
    "private key": r"-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----",
    "credential": r"(?:sk-[\w-]{16,}|gh[pousr]_\w{20,}|github_pat_\w{15,}|AKIA[A-Z0-9]{16})",
    "assigned secret": r"""(?i)\b(?:api[_-]?key|token|password|secret)\s*[:=]\s*['"]?[^\s'"]{6,}""",
    "authenticated URL": r"(?i)https?://[^\s/]+@",
    "control character": r"[\x00-\x08\x0b-\x0c\x0e-\x1f]",
}


def check_text(name, content):
    for label, pattern in CHECKS.items():
        if re.search(pattern, content):
            raise ValueError(f"{name}: possible {label}. Review the file locally.")


def reviewed_files(root=ROOT):
    files = {}
    for name in FILES:
        path = root / name
        if not path.is_file() or path.resolve() != path or path.is_symlink():
            raise ValueError(f"Expected a regular file at {name}")
        text = path.read_text(encoding="utf-8-sig")
        check_text(name, text)
        files[name] = text.encode("utf-8")
    return files


def build_archive(output, root=ROOT):
    payload = reviewed_files(root)
    if output.suffix != ".zip" or output.is_symlink():
        raise ValueError("Choose a regular .zip path")
    # Exclusive creation avoids overwriting an existing release.
    with ZipFile(output, "x") as archive:
        for name, data in payload.items():
            member = ZipInfo("SSR-DE/" + name, date_time=(2000, 1, 1, 0, 0, 0))
            member.create_system = 3
            member.external_attr = 0o100644 << 16
            archive.writestr(member, data, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(output) as archive:
        if archive.testzip() or any(archive.read("SSR-DE/" + k) != v for k, v in payload.items()):
            raise RuntimeError("Archive verification failed")
    return hashlib.sha256(output.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Create a new .zip, otherwise check only")
    args = parser.parse_args()
    if args.output:
        print(build_archive(args.output), args.output.name)
    else:
        print(f"{len(reviewed_files())} reviewed files passed the automated checks")


if __name__ == "__main__":
    main()
