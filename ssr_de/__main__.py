"""Command-line smoke test for both domains."""

import argparse
import json

from .acceleration import ReuseBasedHybridEvaluation
from .demo import crane_example, locomotive_example


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--domain", choices=("crane", "locomotive", "both"), default="both")
    parser.add_argument(
        "--implementation",
        choices=tuple(ReuseBasedHybridEvaluation.LABELS),
        default="original",
        help="Table 3 labels for the synthetic examples: "
        + ", ".join(f"{key} = {name}" for key, name in ReuseBasedHybridEvaluation.LABELS.items()),
    )
    args = parser.parse_args()
    for name, case in (("crane", crane_example), ("locomotive", locomotive_example)):
        if args.domain in (name, "both"):
            print(json.dumps({name: case(args.implementation)}, sort_keys=True))


if __name__ == "__main__":
    main()
