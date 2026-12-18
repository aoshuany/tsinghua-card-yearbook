"""Compose one self-contained HTML document. No network, profiles or analytics."""
from __future__ import annotations

import base64
import json
import os
import re
import tempfile
from pathlib import Path

from . import YEAR
from .ledger import LedgerError, parse_ledger

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ("core", "story", "campus", "tour", "extra", "tracks", "snapshot", "player")
FILENAME = f"清华园，开饭啦！我的{YEAR}校园卡年度报告.html"


def default_output() -> Path:
    # Avoid implicitly choosing a redirected or cloud-synced Documents directory.
    return Path.home() / "清华校园卡年报" / str(YEAR)


def build_html(data: dict) -> str:
    folder = ROOT / "report"
    def read(name):
        return (folder / name).read_text(encoding="utf-8")

    if not data["raw"]:
        raise LedgerError("没有找到 2026 年的消费。请检查导出时间和查询类型。")
    if any(not re.fullmatch(r"[a-zA-Z0-9\u3400-\u9fff（）· _-]+", x)
           for x in data["places"]):
        raise LedgerError("交易地点包含不支持的字符，请重新导出原始账单。")
    payload = {k: data[k] for k in ("places", "raw", "recharges")}
    safe_json = json.dumps(payload, ensure_ascii=True, separators=(",", ":"), allow_nan=False)
    parts = {
        "DATA": safe_json.replace("<", r"\u003c").replace(">", r"\u003e").replace("&", r"\u0026"),
        "style.css": read("style.css"),
        "sound.js": read("sound.js"),
        "report.js": "\n".join(read(f"{name}.js") for name in SCRIPTS)
    }
    for name in ("hero", "extra", "quads"):
        png = (ROOT / "assets" / f"{name}.png").read_bytes()
        parts[name] = "data:image/png;base64," + base64.b64encode(png).decode("ascii")
    return re.sub(r"@@([a-zA-Z.]+)@@", lambda m: parts[m[1]], read("template.html"))


def write_report(data: dict, dest: Path) -> Path:
    dest = Path(dest).expanduser().resolve()
    dest.mkdir(parents=True, exist_ok=True)
    html = build_html(data)
    fd, filename = tempfile.mkstemp(dir=dest, prefix=".campus-", suffix=".tmp")
    tmp = Path(filename)
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as stream:
            stream.write(html)
        # Reserve a fresh filename even for two simultaneous exports.
        for i in range(10000):
            path = dest / (FILENAME if not i else FILENAME[:-5] + f"（{i+1}）.html")
            try:
                path.touch(mode=0o600, exist_ok=False)
            except FileExistsError:
                continue
            try:
                os.replace(tmp, path)
            except OSError:
                path.unlink(missing_ok=True)
                raise
            return path
        raise OSError("Too many reports")
    finally:
        tmp.unlink(missing_ok=True)


def generate(file: Path, dest: Path) -> tuple[Path, dict]:
    data = parse_ledger(Path(file), YEAR)
    return write_report(data, dest), data

