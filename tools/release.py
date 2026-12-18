"""Package only the reviewed files. Never publish a working tree or a personal report."""
from __future__ import annotations

import hashlib
import os
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
APP = "CampusCard2026"
EXE = DIST / (APP + ".exe")
GUIDES = ("使用说明.txt", "THIRD_PARTY_NOTICES.txt")
FILES = {
    "": ("main.py", "campus_card.spec", "build.ps1", "README.md", ".gitignore",
         ".gitattributes", "LICENSE", "CONTRIBUTING.md",
         "requirements.txt", "requirements-build.txt", *GUIDES),
    ".github": ("pull_request_template.md",),
    ".github/ISSUE_TEMPLATE": ("bug_report.md", "feature_request.md"),
    "docs/images": ("cover.png", "launcher.png", "stamps.png"),
    "campus_card": ("__init__.py", "ui.py", "ledger.py", "render.py", "browser.py", "portal.js"),
    "assets": ("hero.png", "quads.png", "extra.png", "card.ico"),
    "report": ("template.html", "style.css", "core.js", "story.js", "campus.js", "extra.js",
               "player.js", "sound.js", "tour.js", "tracks.js", "snapshot.js"),
    "tools": ("collect_notices.py", "release.py", "sync_guide.py"),
    "tests": ("test_browser.py", "test_report.py", "test_ledger.py", "test_launcher.py",
              "test_swipe.py", "test_snapshot.py"),
}


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest() + "  " + path.name + "\n"


def package(name: str, files: dict[str, Path]):
    dest = DIST / f"{APP}-{name}.zip"
    paths = {APP + "/" + k: v for k, v in files.items()}
    with tempfile.TemporaryDirectory(dir=DIST) as temp:
        tmp = Path(temp) / "bundle.zip"
        with ZipFile(tmp, "w", compression=ZIP_DEFLATED, compresslevel=6) as z:
            for key, src in sorted(paths.items()):
                if src.resolve() != src or not src.is_relative_to(ROOT) or not src.is_file():
                    raise ValueError("Invalid package input: " + key)
                if src.suffix in (".html", ".xlsx", ".xls") and key != APP + "/report/template.html":
                    raise ValueError("Refusing to add user content")
                if src.suffix not in (".exe", ".ico", ".png"):
                    body = src.read_text(encoding="utf-8").casefold()
                    if any(s.casefold() in body for p in [ROOT, Path.home()]
                           for s in [str(p), p.as_posix()]):
                        raise ValueError("Private path in " + key)
                    if src.suffix == ".html" and "@@DATA@@" not in body.upper():
                        raise ValueError("Not an empty template")
                z.write(src, key)
        with ZipFile(tmp) as z:
            if z.testzip() or set(z.namelist()) != set(paths):
                raise ValueError("Archive verification failed")
        os.replace(tmp, dest)
    print(dest.name, len(paths), "files, verified")
    return dest


if __name__ == "__main__":
    if not EXE.is_file():
        raise SystemExit("Build the Windows executable first.")
    # Both licenses are also embedded in the standalone executable.
    public = package("Windows-x64", {EXE.name: EXE, "使用说明.txt": ROOT / "使用说明.txt"})
    source = package("Source", {
        (Path(folder) / n).as_posix(): ROOT / folder / n
        for folder, names in FILES.items() for n in names
    })
    (DIST / "SHA256SUMS.txt").write_text(
        "".join(digest(p) for p in [EXE, public]), encoding="ascii", newline="\n")

