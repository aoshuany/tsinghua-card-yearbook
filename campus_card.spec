# -*- mode: python ; coding: utf-8 -*-
from pathlib import Path
from PyInstaller.utils.win32.versioninfo import (
    VSVersionInfo, StringFileInfo, StringTable, StringStruct, FixedFileInfo, VarFileInfo, VarStruct
)

# Whitelist files. Do not sweep in local reports, source spreadsheets, log files or screenshots.
folder = Path(SPECPATH)
components = {
    "assets": ["card.ico", "hero.png", "quads.png", "extra.png"],
    "campus_card": ["portal.js"],
    "report": ["template.html", "style.css", "sound.js", "core.js", "story.js",
               "campus.js", "tour.js", "extra.js", "tracks.js", "snapshot.js", "player.js"],
}
datas = [(str(folder / sub / file), sub) for sub, names in components.items() for file in names]
datas.append((str(folder / "THIRD_PARTY_NOTICES.txt"), "."))
datas.append((str(folder / "LICENSE"), "."))
a = Analysis([str(folder / "main.py")], pathex=[str(folder)], binaries=[], datas=datas,
             hiddenimports=["xml.sax.expatreader", "defusedxml.sax"],
             excludes=["PIL","numpy","pytest","playwright.sync_api"], noarchive=False)
pyz = PYZ(a.pure)
version = VSVersionInfo(
    ffi=FixedFileInfo(filevers=(1,2,0,0), prodvers=(1,2,0,0), mask=0x3f, flags=0,
                      OS=0x40004, fileType=1, subtype=0, date=(0,0)),
    kids=[StringFileInfo([StringTable("080404B0",[
        StringStruct("ProductName","清华园，开饭啦！"),
        StringStruct("FileDescription","2026 校园卡年度报告 · 非官方本地工具"),
        StringStruct("FileVersion","1.2.0"), StringStruct("ProductVersion","1.2.0"),
        StringStruct("OriginalFilename","CampusCard2026.exe")
    ])]), VarFileInfo([VarStruct("Translation",[2052,1200])])])
exe = EXE(pyz, a.scripts, a.binaries, a.datas, [], name="CampusCard2026", debug=False,
          strip=False, upx=False, console=False, disable_windowed_traceback=True,
          version=version,icon=str(folder / "assets" / "card.ico"))

