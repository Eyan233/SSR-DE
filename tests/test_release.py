import subprocess
from zipfile import ZipFile

import pytest

from tools.release import FILES, ROOT, build_archive, check_text


@pytest.mark.parametrize(
    "text",
    [
        "test" + "@example" + ".org",
        "X" + ":/private/file",
        "sk" + "-" + "z" * 30,
        "1" * 13,
        "password" + "=12345678",
    ],
)
def test_detects_unintended_content(text):
    with pytest.raises(ValueError):
        check_text("sample", text)


def test_release_is_allowlisted_and_reproducible(tmp_path):
    root = tmp_path / "sample"
    for name in FILES:
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text("example", encoding="utf-8")
    (root / ".env").write_text("private", encoding="utf-8")
    first = tmp_path / "first.zip"
    assert build_archive(first, root) == build_archive(tmp_path / "second.zip", root)
    with ZipFile(first) as archive:
        assert archive.namelist() == ["SSR-DE/" + name for name in FILES]
    with pytest.raises(FileExistsError):
        build_archive(first, root)


@pytest.mark.skipif(not (ROOT / ".git").exists(), reason="Requires a Git checkout")
def test_tracked_files_match_source_manifest_and_public_assets():
    tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT)
    papers = {"paper/SSR-DE.pdf", "paper/SSR-DE-supplement.pdf"}
    animation = "assets/SSR-DE_en.gif"
    videos = {"assets/SSR-DE_en.mp4", "assets/SSR-DE_zh.mp4"}
    public = papers | videos | {animation}
    assert set(tracked.decode().split("\0")[:-1]) == set(FILES) | public
    assert public.isdisjoint(FILES)
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    for name in public:
        link = f"{name}?raw=true" if name in videos else name
        assert f"]({link})" in readme
        assert not (ROOT / name).is_symlink()
        with (ROOT / name).open("rb") as stream:
            header = stream.read(12)
        if name in videos:
            assert header[4:8] == b"ftyp"
        elif name == animation:
            assert header.startswith(b"GIF89a")
        else:
            assert header.startswith(b"%PDF-")
