"""Keep the user-facing README and plain text manual in sync, without extra dependencies."""
import argparse
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def guide():
    markdown = (ROOT / "README.md").read_text(encoding="utf-8")
    if markdown.count("<!-- developer -->") != 1:
        raise ValueError("README requires one developer section marker")
    first = markdown.partition("<!-- developer -->")[0]
    lines = []
    for line in first.splitlines():
        if line.startswith("!["):
            continue
        line = re.sub(r"^#{1,3} ", "", line).replace("**", "").replace("`", "")
        if line.startswith("[") and "](" in line and " · [" in line:
            lines.extend(label + "  " + link for label, link in re.findall(r"\[([^\]]+)\]\((https?://[^)]+)\)", line))
            continue
        line = re.sub(r"\[([^\]]+)\]\((https?://[^)]+)\)", r"\1（\2）", line)
        lines.append(line.rstrip())
    return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip() + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    opt = parser.parse_args()
    dest = ROOT / "使用说明.txt"
    result = guide()
    if opt.check:
        if dest.read_text(encoding="utf-8-sig") != result:
            raise SystemExit("Regenerate the manual with tools/sync_guide.py")
    else:
        dest.write_text(result, encoding="utf-8-sig", newline="\r\n")
    print("README and user guide match.")

