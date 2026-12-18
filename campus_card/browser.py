"""Interactive SSO/export. The app only manipulates the transaction form."""
from __future__ import annotations

import asyncio
import os
import queue
import re
import tempfile
from contextlib import suppress
from pathlib import Path
from time import monotonic
from urllib.parse import urlsplit

from playwright.async_api import Error, async_playwright

from .ledger import LedgerError, MAX_BYTES, parse_ledger

CARD_HOST = "card.tsinghua.edu.cn"
TRADE = "https://card.tsinghua.edu.cn/userselftrade"
VPN = "https://sslvpn.tsinghua.edu.cn/"
VPN_HELP = "https://its.tsinghua.edu.cn/1wzcycejdh_list.jsp?urltype=tree.TreeTempUrl&wbtreeid=1771"
WEBVPN = "https://webvpn.tsinghua.edu.cn/"
PORTAL = Path(__file__).with_name("portal.js").read_text(encoding="utf-8")
MANUAL = ("请在刚才的浏览器中设置 2026/01/01 至 2026/12/31，查询类型选“所有”，"
          "点击“查询”，再点“EXCEL导出”。程序会接收这次下载。")
LOGIN = ("请只在清华官网完成登录和二次验证。登录后请稍候。"
         "如果停在首页，点下方“回到交易页”。")
CLICK_EXPORT = ("还没收到下载。请在交易页点紫色的“EXCEL导出”，有导出确认框请先确认。"
                "不用重新查询，下载后程序会自动继续。")
RETRY_AFTER = 2.2
HELP_AFTER = 5.0
EXPORT_CONFIRM = re.compile(
    r"(?:温馨提示|提示)?(?:您|请|是否|确定|确认|需要|要|立即|继续|将)*"
    r"(?:导出|下载)(?:本次|全部|所有|当前|查询|的|交易|记录|数据|结果|EXCEL|表格|文件|账单|明细|吗)*"
)


class BrowserIssue(Exception):
    """Only these curated messages may be displayed. Never display Playwright diagnostics."""


class Cancelled(Exception):
    pass


def site(url: str) -> str:
    """Classify navigation without recording URLs, tickets or redirects."""
    try:
        u = urlsplit(url)
        if u.scheme != "https" or u.port not in (None, 443) or u.username is not None:
            return "other"
        host = u.hostname
    except ValueError:
        return "other"
    if host in (CARD_HOST, "webvpn.tsinghua.edu.cn"):
        paths = (u.path, u.fragment.partition("?")[0])
        if any(p.rstrip("/").split("/")[-1].lower().split(".")[0] in ("login", "signin", "logon", "auth") for p in paths):
            return "auth"
        if any(p.rstrip("/").lower().endswith("/userselftrade") for p in paths):
            return "trade"
        return "home" if host == CARD_HOST else "vpn"
    if host in ("id.tsinghua.edu.cn", "auth.tsinghua.edu.cn", "login.tsinghua.edu.cn"):
        return "auth"
    if host in ("sslvpn.tsinghua.edu.cn", "vpn.tsinghua.edu.cn"):
        return "vpn"
    return "other"


async def invoke(frame, action):
    if site(frame.url) != "trade":
        return "outside"
    args = {"action": action, "start": "2026/01/01", "end": "2026/12/31"}
    if action not in ("query", "export", "confirm"):
        return await asyncio.wait_for(frame.evaluate(PORTAL, args), 3)
    handle = await asyncio.wait_for(frame.evaluate_handle(PORTAL, args), 2)
    try:
        target = handle.as_element()
        if target is None:
            return await handle.json_value()
        if site(frame.url) != "trade":
            return "outside"
        # The portal is wider than many laptop screens. Center both axes, then use
        # real browser pointer events with normal hit testing, never a forced click.
        await target.evaluate("""el=>el.scrollIntoView({
            block:'center',inline:'center',behavior:'instant'})""")
        await target.click(delay=55, timeout=1250, no_wait_after=True)
        return {"query": "queried", "export": "exported", "confirm": "confirmed"}[action]
    finally:
        with suppress(Error):
            await handle.dispose()


async def export_form(frame, notify):
    """Drive visible form controls. Stop if date or type cannot be read back."""
    result = await invoke(frame, "fill")
    if result == "combo":
        await asyncio.sleep(.45)
        result = await invoke(frame, "combo")
    if result != "filled":
        return result
    await asyncio.sleep(.38)
    result = await invoke(frame, "query")
    if result != "queried":
        return result
    notify("query", "已选择全年和“所有”，正在等待查询结果。请保持浏览器打开。")
    # A query may reload the frame, render rows in place or enable the export button later.
    await asyncio.sleep(1.25)
    deadline = monotonic() + 4.5
    while monotonic() < deadline:
        try:
            result = await invoke(frame, "export")
        except Error:
            result = "waiting"
        if result not in ("busy", "waiting"):
            return result
        await asyncio.sleep(.25)
    return "manual"


async def drive_export(frame, notify):
    """Wait for a real download in run_session. A click alone is not a download."""
    page = frame.page
    await page.bring_to_front()
    confirming = False
    confirmed = False
    declined = False

    async def on_dialog(dialog):
        nonlocal confirmed, declined
        # Playwright dismisses unhandled native confirms. Limit acceptance to
        # a single, unambiguous export confirmation on the transaction tab.
        with suppress(Error):
            if (confirming and not confirmed and dialog.type == "confirm"
                    and site(page.url) == "trade" and site(frame.url) == "trade"
                    and len(dialog.message) <= 100
                    and EXPORT_CONFIRM.fullmatch(re.sub(r"[\s，。？?!！:：]", "", dialog.message.upper()))):
                confirmed = True
                await dialog.accept()
            else:
                declined = True
                await dialog.dismiss()

    def update(phase, message):
        nonlocal confirming
        if phase == "query":
            confirming = True
        notify(phase, message)

    page.on("dialog", on_dialog)
    try:
        result = await export_form(frame, update)
        if result != "exported":
            return result
        notify("export", "正在请求导出，尚未收到文件。请保持窗口打开，有导出提示时请核对。")
        started = monotonic()
        retried = False
        while monotonic() - started < HELP_AFTER:
            await asyncio.sleep(.2)
            if declined:
                return "manual"
            if not confirmed:
                state = await invoke(frame, "confirm")
                if state == "dialog":
                    return "prompt"
                if state == "confirmed":
                    confirmed = True
                    notify("export", "已确认导出，正在接收官网返回的文件。")
                    continue
                if state == "outside":
                    return "prompt"
            if not confirmed and not retried and monotonic() - started >= RETRY_AFTER:
                retry = await invoke(frame, "export")
                if retry in ("busy", "waiting"):
                    continue
                if retry != "exported":
                    return "prompt" if retry == "dialog" else "manual"
                retried = True
                notify("export", "尚未收到文件，已重试一次导出。仍无下载时请点网页上的“EXCEL导出”。")
        return "prompt"
    finally:
        page.remove_listener("dialog", on_dialog)


async def launch_browser(pw, folder: Path, *, headless=False):
    # Non-persistent contexts never use the user's normal profile. Only installed, signed
    # browser channels are requested. No remote debugging port or browser state file.
    for channel in ("msedge", "chrome"):
        try:
            return await pw.chromium.launch(
                channel=channel, headless=headless, chromium_sandbox=True, timeout=22000,
                downloads_path=folder,
                args=["--disable-sync", "--no-first-run", "--no-default-browser-check"]
                     + ([] if headless else ["--start-maximized"]),
                ignore_default_args=["--disable-client-side-phishing-detection"],
            )
        except Error:
            continue
    raise BrowserIssue("没能启动独立浏览器。请安装或更新 Edge 或 Chrome，也可以用自己的浏览器导出后选择“导入 Excel”。")


async def navigate(page, url):
    try:
        await page.bring_to_front()
        await page.goto(url, wait_until="commit", timeout=18000)
        return True
    except Error:
        return False


async def run_session(context, folder, commands, notify, session_seconds=1200):
    """Collect only a workbook downloaded in this temporary browser session."""
    inbox = asyncio.Queue()
    visited_trade = set()
    watched = set()

    def attach(page):
        if page in watched:
            return
        watched.add(page)

        def remember(frame):
            if site(frame.url) == "trade":
                visited_trade.add(page)
        async def receive(download):
            # Do not take files from a VPN login or installer download.
            source = site(page.url)
            allowed = source == "trade" or (page in visited_trade and source == "home")
            if not allowed and (source == "home" or page.url == "about:blank"):
                # An export link may spawn a new empty tab.
                try:
                    opener = await page.opener()
                    allowed = bool(opener and site(opener.url) == "trade")
                except Error:
                    return
            if source == "vpn" and page in visited_trade:
                allowed = any(site(f.url) == "trade" for f in page.frames)
            # Some export endpoints provide no extension or a generic response
            # name. Only parse actual workbook bytes with the expected headers.
            suffix = Path(download.suggested_filename).suffix.lower()
            if allowed and suffix in ("", ".xlsx", ".xls", ".bin", ".do", ".action", ".download", ".dat", ".txt"):
                inbox.put_nowait(download)
        page.on("framenavigated", remember)
        page.on("download", receive)

    context.on("page", attach)
    page = await context.new_page()
    attach(page)
    last = None
    def status(phase, msg):
        nonlocal last
        if (phase, msg) != last:
            notify(phase, msg)
            last = (phase, msg)

    async def goto_card():
        status("login", "正在打开清华校园卡交易记录查询页。")
        if not await navigate(page, TRADE):
            status("network", "暂时无法访问校园卡。校外请先连接学校 VPN，成功后点“回到交易页”。遇到证书警告请停止登录。")
            return False
        status("login", LOGIN)
        return True

    deadline = monotonic() + session_seconds
    await goto_card()
    attempted = False
    redirects = 0
    home_since = form_since = None
    paused = False
    while monotonic() < deadline:
        if not inbox.empty():
            item = inbox.get_nowait()
            status("download", "浏览器已开始下载。完成后程序会在本机核对表头和交易日期。")
            # Always use the Download object, never the browser's configured
            # Downloads folder or a filename supplied by the website.
            with tempfile.NamedTemporaryFile(dir=folder, prefix="statement-", suffix=".tmp", delete=False) as file:
                target = Path(file.name)
            try:
                await asyncio.wait_for(item.save_as(target), 15)
                if target.stat().st_size > MAX_BYTES:
                    raise LedgerError("导出文件超过 8 MB，请核对查询范围。")
                data = parse_ledger(target)
                status("generate", "账单读取完成。正在关闭临时窗口并清理下载。")
                return data
            except (Error, OSError, asyncio.TimeoutError):
                status("manual", "下载未完成。请点交易页上的“EXCEL导出”，或选择已经下载的 Excel。")
            except LedgerError as exc:
                status("manual", str(exc) + " 请重新导出，或选择已下载的 Excel。")
            finally:
                target.unlink(missing_ok=True)
            attempted = True
        if not context.pages and inbox.empty():
            raise BrowserIssue("浏览器已关闭。可以重新打开查询页，或直接导入自己的账单。")
        if page.is_closed() and context.pages:
            page = context.pages[-1]
        try:
            command = commands.get_nowait()
        except queue.Empty:
            command = None
        if command == "cancel":
            raise Cancelled
        if isinstance(command, tuple) and command[0] == "import":
            # A file picked by the user is always read-only and stays in place.
            paused = attempted = True
            status("import", "正在本机核对你选择的账单。")
            try:
                data = parse_ledger(command[1])
            except LedgerError as exc:
                status("manual", str(exc) + " 请重新选择已下载的 Excel。")
                continue
            status("generate", "账单读取完成。正在关闭临时窗口并清理本次临时下载。")
            return data
        if command in ("vpn", "help", "webvpn"):
            tab = await context.new_page()
            attach(tab)
            await navigate(tab, {"vpn": VPN, "help": VPN_HELP, "webvpn": WEBVPN}[command])
            status("vpn", "请在学校页面完成验证。连接校园网后点“回到交易页”。交互查询建议使用校方 VPN 客户端。")
            continue
        if command == "manual":
            paused = attempted = True
            with suppress(Error):
                await page.bring_to_front()
            status("manual", MANUAL)
        if command in ("card", "retry"):
            paused = attempted = False
            home_since = form_since = None
            redirects = 0
            if command == "card" or site(page.url) != "trade":
                await goto_card()
            else:
                await page.bring_to_front()
                status("query", "正在重新识别查询条件。")
            continue
        if paused:
            await asyncio.sleep(.35)
            continue
        forms = [(p, f) for p in reversed(context.pages) if site(p.url) in ("home", "trade", "vpn")
                 for f in p.frames if site(f.url) == "trade"]
        if forms:
            page, frame = forms[0]
            visited_trade.add(page)
            home_since = None
            if form_since is None:
                form_since = monotonic()
            if not attempted:
                if monotonic()-form_since < .55:
                    await asyncio.sleep(.2)
                    continue
                status("query", "正在核对开始时间、结束时间和查询类型。")
                try:
                    # Let a request to pause or return to the portal interrupt waits
                    # between filling fields, running the query and clicking Export.
                    pending = asyncio.create_task(drive_export(frame, status))
                    try:
                        while not pending.done() and commands.empty() and inbox.empty():
                            await asyncio.wait((pending,), timeout=.06)
                        if not inbox.empty() or not commands.empty():
                            continue
                        result = pending.result()
                    finally:
                        if not pending.done():
                            pending.cancel()
                        await asyncio.gather(pending, return_exceptions=True)
                except (Error, asyncio.TimeoutError):
                    result = "waiting"
                if result in ("manual", "prompt", "dialog") or monotonic()-form_since > 6:
                    attempted = True
                    status("manual", CLICK_EXPORT if result == "prompt" else MANUAL)
        else:
            form_since = None
            # Follow a legitimate post-authentication redirect even when it opened another tab.
            home = next((p for p in reversed(context.pages) if site(p.url) == "home"), None)
            if home and not attempted:
                page = home
                if home_since is None:
                    home_since = monotonic()
                if monotonic()-home_since > 2.0:
                    if redirects < 2:
                        redirects += 1
                        home_since = None
                        await goto_card()
                    else:
                        status("manual", "登录后仍在首页。请从“服务大厅”进入“交易记录查询”，程序将自动继续。")
            elif site(page.url) == "auth":
                home_since = None
                status("login", LOGIN)
        await asyncio.sleep(.18)
    raise BrowserIssue("等待已达 20 分钟，临时会话已结束。请重新开始，或手动导入账单。")


async def acquire(commands, stop, notify, *, probe=False):
    """Run in one worker, always await teardown, including cancellation mid-download."""
    for key in ("PWDEBUG", "DEBUG", "PLAYWRIGHT_DEBUG", "NODE_DEBUG", "NODE_OPTIONS"):
        os.environ.pop(key, None)
    os.environ["PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD"] = "1"
    with tempfile.TemporaryDirectory(prefix="campus-card-") as tmp:
        folder = Path(tmp)
        async with async_playwright() as pw:
            browser = await launch_browser(pw, folder, headless=probe)
            try:
                context = await browser.new_context(accept_downloads=True, no_viewport=True,
                                                    locale="zh-CN", service_workers="block")
                try:
                    if probe:
                        p = await context.new_page()
                        await p.set_content("<title>local</title>")
                        return await p.title() == "local"
                    task = asyncio.create_task(run_session(context, folder, commands, notify))
                    try:
                        while not task.done():
                            if stop.is_set():
                                raise Cancelled
                            await asyncio.sleep(.2)
                        return task.result()
                    finally:
                        if not task.done():
                            task.cancel()
                            await asyncio.gather(task, return_exceptions=True)
                finally:
                    await context.close()
            finally:
                await browser.close()

