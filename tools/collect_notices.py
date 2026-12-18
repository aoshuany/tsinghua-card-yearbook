"""Build THIRD_PARTY_NOTICES.txt offline, using the current build environment."""

from __future__ import annotations

import json
import os
import platform
import re
import subprocess
import sys
import tkinter
from importlib import metadata
from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[1] / "THIRD_PARTY_NOTICES.txt"
PACKAGES = ("openpyxl", "xlrd", "defusedxml", "et-xmlfile", "playwright",
            "pyee", "greenlet", "typing-extensions", "PyInstaller")
# The Python requirements of Playwright vary by release and Python version.
OPTIONAL = {"pyee", "typing-extensions"}
NOTICE = re.compile(
    r"(?i)^(?:(?:licen[cs]e|copying|authors?|copyright|notice|third[._-]?party[._-]?notices?)"
    r"(?:[._-].*)?|.+\.licen[cs]e)$"
)


def read(path: Path) -> str:
    text = path.read_text(encoding="utf-8-sig")
    if not text.strip():
        raise ValueError(f"Empty notice file: {path.name}")
    return text


def package_notices(dist: metadata.Distribution) -> dict[str, str]:
    """Include both legacy dist-info notices and PEP 639 licenses/ directories."""
    notices = {}
    for item in sorted(dist.files or ()):
        if not item.parts[0].endswith((".dist-info", ".egg-info")) or ".." in item.parts:
            continue
        if "licenses" in item.parts[1:-1] or NOTICE.fullmatch(item.name):
            label = "/".join(item.parts[1:])
            notices[label] = read(Path(dist.locate_file(item)))
    if not notices:
        raise ValueError(f"No license text for {dist.name}")
    return notices


def playwright_notices(dist: metadata.Distribution):
    driver = Path(dist.locate_file("playwright/driver"))
    node = driver / ("node.exe" if os.name == "nt" else "node")
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith("NODE_")}
    version = subprocess.check_output([str(node), "--version"], env=env, timeout=10,
                                      stderr=subprocess.DEVNULL, text=True).strip()
    if not re.fullmatch(r"v\d+\.\d+\.\d+(?:[-+][\w.-]+)?", version):
        raise ValueError("Could not identify the packaged Node.js version")
    yield f"Node.js {version} (Playwright driver)", {"LICENSE": read(driver / "LICENSE")}

    package = driver / "package"
    version = json.loads(read(package / "package.json"))["version"]
    notices = {}
    # ThirdPartyNotices.txt may be only an index. Keep the actual bundle sidecars too.
    for path in sorted(package.rglob("*")):
        if path.is_file() and NOTICE.fullmatch(path.name):
            notices[path.relative_to(package).as_posix()] = read(path)
    for name in ("LICENSE", "NOTICE", "ThirdPartyNotices.txt"):
        if name not in notices:
            raise ValueError(f"Missing Playwright driver notice: {name}")
    if "lib/utilsBundle.js.LICENSE" in notices["ThirdPartyNotices.txt"] and \
            "lib/utilsBundle.js.LICENSE" not in notices:
        raise ValueError("Missing Playwright bundle licenses")
    yield f"Playwright Core {version}", notices


def runtime_notices():
    base = Path(sys.base_prefix)
    yield f"Python {platform.python_version()}", {"LICENSE.txt": read(base / "LICENSE.txt")}
    tcl = tkinter.Tcl()  # Does not require a window or a display.
    library = Path(tcl.eval("info library"))
    tk = library.parent / f"tk{tkinter.TkVersion}"
    # Windows Python commonly installs just one license.terms for the Tcl/Tk pair.
    notices = {}
    for folder in (library, tk):
        path = folder / "license.terms"
        if path.is_file():
            text = read(path)
            if text not in notices.values():
                notices[f"{folder.name}/license.terms"] = text
    if not notices:
        raise ValueError("Missing Tcl/Tk license.terms")
    yield f"Tcl {tcl.eval('info patchlevel')} / Tk {tkinter.TkVersion}", notices


def collect():
    yield from runtime_notices()
    for name in PACKAGES:
        try:
            dist = metadata.distribution(name)
        except metadata.PackageNotFoundError:
            if name in OPTIONAL:
                print(f"Optional distribution absent: {name}", file=sys.stderr)
                continue
            raise ValueError(f"Missing build dependency: {name}") from None
        label = f"{name} {dist.version}"
        if name == "PyInstaller":
            label += " (build tool and bootloader)"
        yield label, package_notices(dist)
        if name == "playwright":
            yield from playwright_notices(dist)


def main():
    sections = list(collect())
    parts = ["第三方软件声明 / THIRD-PARTY SOFTWARE NOTICES\n",
             "以下内容摘自构建环境中随各组件提供的许可文件和声明。\n\n"]
    for i, (label, _) in enumerate(sections, 1):
        parts.append(f"{i:02d}. {label}\n")
    for i, (label, files) in enumerate(sections, 1):
        parts.append(f"\n{'=' * 76}\n{i:02d}. {label}\n{'=' * 76}\n")
        for source, body in files.items():
            parts.append(f"\n--- {source} ---\n\n{body}")
            if not body.endswith("\n"):
                parts.append("\n")
    text = "".join(parts)
    for private in (Path.home(), Path(sys.prefix), Path(sys.base_prefix), OUTPUT.parent):
        if any(s.casefold() in text.casefold() for s in {str(private), private.as_posix()}):
            raise ValueError("Local path in notice text. Check build inputs.")
    OUTPUT.write_text(text, encoding="utf-8", newline="\n")
    print(f"{OUTPUT.name}: {len(sections)} components, "
          f"{sum(len(files) for _, files in sections)} original notice files")


if __name__ == "__main__":
    try:
        main()
    except (OSError, subprocess.SubprocessError) as error:
        raise SystemExit(f"Cannot collect local notices ({type(error).__name__}).") from None
    except ValueError as error:
        raise SystemExit(str(error)) from None
