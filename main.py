"""Windows entry point and offline command line."""
from __future__ import annotations

import argparse
import asyncio
import queue
import sys
import threading
from pathlib import Path

from campus_card.ledger import LedgerError
from campus_card.render import default_output, generate


def main() -> int:
    args = argparse.ArgumentParser(description="清华园，开饭啦！校园卡年度报告")
    modes = args.add_mutually_exclusive_group()
    modes.add_argument("--input", type=Path, help="从本地校园卡 Excel 生成 2026 年报")
    modes.add_argument("--check-browser", action="store_true", help="离线检查临时浏览器启动能力")
    args.add_argument("--output", type=Path, help="HTML 保存目录")
    args.add_argument("--no-open", action="store_true", help="生成后不打开报告")
    opt = args.parse_args()
    if opt.check_browser:
        from campus_card.browser import acquire
        ok = asyncio.run(acquire(queue.Queue(), threading.Event(), lambda *_: None, probe=True))
        return 0 if ok else 3
    if opt.input:
        path, _ = generate(opt.input, opt.output or default_output())
        if sys.stdout:
            print("报告已保存", path)
        if not opt.no_open:
            from campus_card.ui import open_local
            open_local(path)
        return 0
    from campus_card.ui import main as run
    run()
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        msg = str(exc) if isinstance(exc, LedgerError) else "运行未完成。请检查文件、浏览器及目录权限。"
        if sys.stderr:
            print(msg, file=sys.stderr)
        elif not sys.argv[1:]:
            from tkinter import messagebox
            messagebox.showerror("无法启动", msg)
        raise SystemExit(2)

