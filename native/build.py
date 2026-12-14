"""Build the optional PyO3 extension using the active Python interpreter."""

import os
import shutil
import subprocess
import sys
import sysconfig
from pathlib import Path


def main():
    root = Path(__file__).resolve().parent
    target = root / "target"
    subprocess.run(
        ["cargo", "build", "--release", "--locked", "--target-dir", str(target)],
        cwd=root,
        env=dict(os.environ, PYO3_PYTHON=sys.executable),
        check=True,
    )
    name = (
        "ssr_kernels.dll"
        if os.name == "nt"
        else "libssr_kernels.dylib"
        if sys.platform == "darwin"
        else "libssr_kernels.so"
    )
    output = root.parent / ("ssr_kernels" + sysconfig.get_config_var("EXT_SUFFIX"))
    shutil.copyfile(target / "release" / name, output)


if __name__ == "__main__":
    main()
