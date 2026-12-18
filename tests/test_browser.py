"""Exercise the export workflow in an offline, disposable browser context."""
import asyncio
import io
import queue
import tempfile
import time
import unittest
from pathlib import Path

from openpyxl import Workbook

try:
    from playwright.async_api import async_playwright
except ImportError:
    async_playwright = None
else:
    from campus_card import browser


TRADE = "https://card.tsinghua.edu.cn/userselftrade"
HOME = "https://card.tsinghua.edu.cn/index"
AUTH = "https://id.tsinghua.edu.cn/synthetic-login"
OUTSIDE = "https://example.invalid/userselftrade"
EXPORT = "https://card.tsinghua.edu.cn/synthetic-export"
VPN = "https://sslvpn.tsinghua.edu.cn/"

LOGIN = f"""
<form>
  <label>账号<input autocomplete="username"></label>
  <label>密码<input type="password"></label>
  <button type="button" id="login" onclick="location.replace('{HOME}')">模拟登录完成</button>
</form>
"""
FORM = f"""
<form>
  <div><label for="a">开始时间：</label><input id="a" placeholder="yyyy/MM/dd"></div>
  <div><label for="b">结束时间：</label><input id="b" placeholder="yyyy/MM/dd"></div>
  <div><label for="kind">查询类型：</label>
    <select id="kind">
      <option value="spend">消费</option><option value="all">所有</option>
    </select>
  </div>
  <button id="query" type="button">查询</button>
  <a id="export" download="sample.xlsx" hidden>EXCEL导出</a>
</form>
<script>
  const get = id => document.getElementById(id);
  window.steps = [];
  get("query").onclick = async () => {{
    const values = ["a", "b", "kind"].map(id => get(id).value);
    steps.push(["query", ...values]);
    if (values.join() === "2026/01/01,2026/12/31,all") {{
      // Chromium can send anchor downloads straight to its download manager.
      // Fetch through the offline route first, then download a real local blob.
      const result = await fetch("{EXPORT}");
      get("export").href = URL.createObjectURL(await result.blob());
      get("export").hidden = false;
    }}
  }};
  get("export").onclick = () => steps.push(["export"]);
</script>
"""

# Unassociated labels, read-only date pickers and a non-native category selector.
PICKERS = f"""
<div>
  <div><span>开始时间</span><input id="a" readonly value="2026/01/01"></div>
  <div><span>结束时间</span><input id="b" readonly value="2026/03/31"></div>
  <div><span>查询类型</span>
    <input role="combobox" id="kind" readonly value="所有" aria-expanded="false">
    <ul id="choices" role="listbox" hidden><li role="option">所有</li><li role="option">消费</li></ul>
  </div>
  <button id="query"><span>查询</span></button>
  <button id="export" disabled><span>EXCEL导出</span></button>
</div>
<script>
  const get = id => document.getElementById(id);
  window.steps = [];
  get("kind").onclick = () => {{
    steps.push(["open"]);
    get("choices").hidden = false;
    get("kind").setAttribute("aria-expanded", "true");
  }};
  get("choices").onclick = event => {{
    get("kind").value = event.target.textContent;
    get("kind").setAttribute("aria-expanded", "false");
    get("choices").hidden = true;
  }};
  get("query").onclick = async () => {{
    const values = [get("a").value, get("b").value, get("kind").value === "所有" ? "all" : "spend"];
    steps.push(["query", ...values]);
    const result = await fetch("{EXPORT}");
    const file = document.createElement("a");
    file.href = URL.createObjectURL(await result.blob());
    file.download = "sample.xlsx";
    get("export").onclick = () => {{ steps.push(["export"]); file.click() }};
    get("export").disabled = false;
  }};
</script>
"""


def narrow_form(ignored_exports=0, *, extensionless=False):
    """Both toolbar controls start outside the viewport, in separate wrappers."""
    filename = "用户交易记录" if extensionless else "sample.xlsx"
    return PICKERS + f"""
    <style>
      body {{ margin: 0; }}
      .cell {{ position: absolute; top: 160px; left: 930px; width: 180px; }}
      .cell + .cell {{ left: 1860px; }}
      .cell button {{ width: 145px; height: 44px; }}
    </style>
    <script>
      window.exportTimes = [];
      window.rejected = [];
      for (const id of ["query", "export"]) {{
        const cell = document.createElement("div");
        cell.className = "cell";
        get(id).before(cell);
        cell.append(get(id));
      }}
      function accept(event) {{
        const button = event.currentTarget;
        const r = button.getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const visible = x > 0 && x < innerWidth && y > 0 && y < innerHeight &&
                        button.contains(document.elementFromPoint(x, y));
        if (event.isTrusted && visible && scrollX > 0) return true;
        rejected.push([button.id, event.isTrusted, visible, scrollX]);
        return false;
      }}
      get("query").onclick = async event => {{
        if (!accept(event)) return;
        const type = get("kind").value === "所有" ? "all" : "spend";
        steps.push(["query", get("a").value, get("b").value, type]);
        const result = await fetch("{EXPORT}");
        // A missing MIME type makes Edge append .txt to the requested name.
        const file = document.createElement("a");
        file.download = "{filename}";
        const data = new Blob([await result.arrayBuffer()], {{type: "application/octet-stream"}});
        file.href = URL.createObjectURL(data);
        get("export").onclick = click => {{
          if (!accept(click)) return;
          steps.push(["export"]);
          exportTimes.push(Date.now());
          if (exportTimes.length > {ignored_exports}) file.click();
        }};
        get("export").disabled = false;
      }};
    </script>
    """


def sample_xlsx(place="模拟食堂"):
    stream = io.BytesIO()
    book = Workbook()
    sheet = book.active
    sheet.append(["模拟交易记录"])
    sheet.append(["交易地点", "交易金额（元）", "交易时间", "交易事件", "余额（元）"])
    sheet.append(["在线充值", 30, "2026-01-01 00:00:00", "微信充值", 30])
    sheet.append([place, 4.25, "2026-12-31 23:59:59", "持卡人消费", 25.75])
    book.save(stream)
    book.close()
    return stream.getvalue()


@unittest.skipIf(async_playwright is None, "Playwright is not installed")
class ExportTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.downloads = self.folder / "模拟 自选下载目录"
        self.downloads.mkdir()
        pw = await self.enterAsyncContext(async_playwright())
        try:
            engine = await browser.launch_browser(pw, self.downloads, headless=True)
        except browser.BrowserIssue:
            self.skipTest("Chrome or Microsoft Edge is unavailable")
        self.addAsyncCleanup(engine.close)
        self.context = await engine.new_context(
            accept_downloads=True, offline=True, service_workers="block", locale="zh-CN",
        )
        self.addAsyncCleanup(self.context.close)
        self.context.set_default_timeout(4000)
        self.urls = []
        self.pages = {TRADE: FORM, HOME: "<p>模拟首页</p>", AUTH: LOGIN, OUTSIDE: FORM}
        self.payload = sample_xlsx()
        self.phases = []
        self.manual_notices = []
        self.manual = asyncio.Event()
        self.network = asyncio.Event()
        self.commands = queue.Queue()
        await self.context.route("**/*", self.serve)

    async def serve(self, route):
        # Every request is fulfilled from memory or aborted, including unexpected URLs.
        url = route.request.url
        self.urls.append(url)
        if url == EXPORT:
            await route.fulfill(
                body=self.payload,
                content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                headers={"Content-Disposition": 'attachment; filename="sample.xlsx"'},
            )
        elif url in self.pages:
            await route.fulfill(body=self.pages[url], content_type="text/html; charset=utf-8")
        else:
            await route.abort()

    def notify(self, phase, message):
        self.phases.append(phase)
        if phase == "manual":
            self.manual_notices.append((time.time() * 1000, message))
            self.manual.set()
        elif phase == "network":
            self.network.set()

    async def start(self):
        async with self.context.expect_page() as event:
            self.task = asyncio.create_task(browser.run_session(
                self.context, self.folder, self.commands, self.notify, session_seconds=15,
            ))
            self.addAsyncCleanup(self.stop)
        return await event.value

    async def stop(self):
        if not self.task.done():
            self.task.cancel()
        await asyncio.gather(self.task, return_exceptions=True)

    async def check_export(self, page, *, attempts=1, preserved=()):
        actual = await asyncio.wait_for(self.task, 12)
        self.assertEqual(actual, {
            "places": ["模拟食堂"],
            "raw": [["1231235959", 0, 425, 2575]],
            "recharges": [["0101000000", 3000, 3000]],
            "skipped": 0,
        })
        self.assertEqual(await page.evaluate("steps"),
                         [["query", "2026/01/01", "2026/12/31", "all"]] + [["export"]] * attempts)
        self.assertIn("download", self.phases)
        self.assertEqual(self.phases[-1], "generate")
        self.assertFalse((self.folder / "statement.xlsx").exists())
        # The original download belongs to Playwright until its context closes.
        await self.context.close()
        self.assertCountEqual([p for p in self.folder.rglob("*") if p.is_file()], preserved)

    async def start_narrow(self, ignored_exports=0, *, extensionless=False):
        self.pages[TRADE] = narrow_form(ignored_exports, extensionless=extensionless)
        page = await self.start()
        await page.set_viewport_size({"width": 380, "height": 640})
        await page.locator(".cell #query").wait_for()
        self.assertTrue(await page.evaluate("""
            ["query", "export"].every(id => get(id).getBoundingClientRect().left > innerWidth)
        """))
        return page

    async def test_trusted_offscreen_clicks_and_extensionless_download(self):
        other = self.downloads / "旁边的旧表.xlsx"
        original = sample_xlsx("不应导入的旧记录")
        other.write_bytes(original)
        modified = other.stat().st_mtime_ns
        page = await self.start_narrow(extensionless=True)
        download = await page.wait_for_event("download", timeout=9000)
        self.assertEqual(download.suggested_filename, "用户交易记录")
        self.assertEqual((await download.path()).parent.resolve(), self.downloads.resolve())
        self.assertEqual(await page.evaluate("rejected"), [])
        await self.check_export(page, preserved=[other])
        self.assertEqual(other.read_bytes(), original)
        self.assertEqual(other.stat().st_mtime_ns, modified)
        self.assertNotIn("manual", self.phases)

    async def test_retry_export_without_repeating_query(self):
        page = await self.start_narrow(ignored_exports=1)
        await page.wait_for_function("exportTimes.length >= 2", timeout=10000)
        first, retry = await page.evaluate("exportTimes")
        self.assertGreater(retry, first)
        self.assertLessEqual(retry - first, 3500)
        self.assertEqual(await page.evaluate("rejected"), [])
        await self.check_export(page, attempts=2)
        self.assertNotIn("manual", self.phases)
        self.assertEqual(self.urls.count(EXPORT), 1)

    async def test_manual_after_two_silent_attempts_still_receives_download(self):
        page = await self.start_narrow(ignored_exports=2)
        await page.wait_for_function("exportTimes.length >= 1", timeout=7000)
        await asyncio.wait_for(self.manual.wait(), 7)
        first, retry = await page.evaluate("exportTimes")
        notice_time, hint = self.manual_notices[0]
        self.assertGreaterEqual(notice_time, retry)
        self.assertLessEqual(notice_time - first, 7000)
        self.assertRegex(hint.upper(), r"(点|按)[^。\n]{0,20}EXCEL\s*导出")
        self.assertFalse(self.task.done())
        self.assertEqual(await page.evaluate("rejected"), [])
        await page.locator("#export").click()
        await self.check_export(page, attempts=3)
        self.assertEqual(self.urls.count(EXPORT), 1)

    async def test_confirm_export_with_browser_dialog(self):
        self.pages[TRADE] = PICKERS.replace("file.click()", 'if (confirm("确认导出交易记录吗？")) file.click()')
        await self.check_export(await self.start())
        self.assertNotIn("manual", self.phases)

    async def test_confirm_export_with_html_dialog(self):
        self.pages[TRADE] = PICKERS.replace("file.click()", """
          const box = document.createElement("dialog");
          box.innerHTML = "<p>是否导出 Excel？</p><button>取消</button><button>确定</button>";
          document.body.append(box);
          box.lastChild.onclick = () => {box.close(); file.click()};
          box.showModal();
        """)
        await self.check_export(await self.start())
        self.assertNotIn("manual", self.phases)

    async def test_unrelated_confirmation_is_never_accepted(self):
        self.pages[TRADE] = PICKERS.replace("file.click()", 'if (confirm("确认修改信息吗？")) file.click()')
        await self.start()
        await asyncio.wait_for(self.manual.wait(), 7)
        self.assertNotIn("download", self.phases)
        self.assertFalse(self.task.done())

    async def test_explicit_user_file_during_session(self):
        self.pages[TRADE] = FORM.replace('<select id="kind">', '<select id="kind" disabled>')
        await self.start()
        await asyncio.wait_for(self.manual.wait(), 6)
        bad = self.downloads / "无效.xlsx"
        bad.write_bytes(b"invalid")
        for _ in range(2):
            self.manual.clear()
            self.commands.put(("import", bad))
            await asyncio.wait_for(self.manual.wait(), 3)
            self.assertEqual(self.phases[-2:], ["import", "manual"])
        selected = self.downloads / "指定文件.xlsx"
        content = sample_xlsx("自选食堂")
        selected.write_bytes(content)
        self.commands.put(("import", selected))
        data = await asyncio.wait_for(self.task, 5)
        self.assertEqual(data["places"], ["自选食堂"])
        self.assertEqual(selected.read_bytes(), content)
        self.assertEqual(self.phases[-2:], ["import", "generate"])

    async def test_login_home_redirect_query_and_export(self):
        self.pages[TRADE] = f"<script>location.replace('{AUTH}')</script>"
        page = await self.start()
        await page.wait_for_url(AUTH)
        self.assertEqual(await page.locator("input").evaluate_all("els => els.map(e=>e.value)"),
                         ["", ""])
        self.pages[TRADE] = FORM
        await page.locator("#login").click()
        await page.wait_for_url(HOME)
        await self.check_export(page)
        self.assertNotIn("manual", self.phases)
        self.assertLess(self.phases.index("query"), self.phases.index("download"))
        self.assertEqual([url for url in self.urls if url in self.pages or url == EXPORT],
                         [TRADE, AUTH, HOME, TRADE, EXPORT])

    async def test_manual_export_after_unavailable_category(self):
        self.pages[TRADE] = FORM.replace('<select id="kind">', '<select id="kind" disabled>')
        page = await self.start()
        await asyncio.wait_for(self.manual.wait(), 6)
        self.assertEqual(await page.evaluate("steps"), [])
        self.assertNotIn(EXPORT, self.urls)
        # Simulate a person making the missing selection, querying and exporting.
        await page.locator("#kind").evaluate("el => el.disabled = false")
        await page.locator("#kind").select_option("all")
        await page.locator("#query").click()
        await page.locator("#export").click()
        await self.check_export(page)

    async def test_vpn_return_to_readonly_transaction_form(self):
        # Simulate a disconnected campus network, then the user choosing both
        # "VPN" and "回到交易页". No VPN or external login is actually used.
        del self.pages[TRADE]
        self.pages[VPN] = '<button onclick="this.textContent=\'已连接\'">连接</button>'
        page = await self.start()
        await asyncio.wait_for(self.network.wait(), 5)
        async with self.context.expect_page() as event:
            self.commands.put("vpn")
        tab = await event.value
        await tab.wait_for_url(VPN)
        await tab.get_by_role("button", name="连接").click()
        await tab.get_by_text("已连接").wait_for()
        self.assertNotIn("query", self.phases)
        self.pages[TRADE] = PICKERS
        self.commands.put("card")
        await self.check_export(page)
        self.assertNotIn("manual", self.phases)
        self.assertLess(self.phases.index("network"), self.phases.index("vpn"))
        self.assertLess(self.phases.index("vpn"), self.phases.index("query"))
        self.assertEqual([url for url in self.urls if url in (TRADE, VPN, EXPORT)],
                         [TRADE, VPN, TRADE, EXPORT])

    async def test_stop_when_picker_reverts_or_export_is_unavailable(self):
        self.pages[TRADE] = PICKERS
        page = await self.context.new_page()
        await page.goto(TRADE)
        frame = page.main_frame
        # A date picker may discard a programmatic value on blur.
        await page.evaluate("get('b').onblur = () => {get('b').value = '2026/03/31'}")
        self.assertEqual(await browser.export_form(frame, self.notify), "manual")
        self.assertEqual(await page.evaluate("steps"), [])
        self.assertNotIn(EXPORT, self.urls)

        await page.reload()
        await page.evaluate("get('kind').value = '消费'")
        self.assertEqual(await browser.invoke(frame, "fill"), "combo")
        self.assertEqual(await browser.invoke(frame, "combo"), "filled")
        self.assertEqual(await page.locator("#kind").input_value(), "所有")
        self.assertEqual(await browser.invoke(frame, "query"), "queried")
        await page.locator("#export:enabled").wait_for()
        await page.evaluate("get('query').setAttribute('aria-busy', 'true')")
        self.assertEqual(await browser.invoke(frame, "export"), "busy")
        await page.evaluate("get('query').removeAttribute('aria-busy'); get('export').disabled = true")
        self.assertEqual(await browser.invoke(frame, "export"), "waiting")
        # An enabled export for a subsequently changed category is stale.
        await page.evaluate("get('export').disabled = false; get('kind').value = '消费'")
        self.assertEqual(await browser.invoke(frame, "export"), "manual")
        self.assertEqual(await page.evaluate("steps"), [
            ["open"], ["query", "2026/01/01", "2026/12/31", "all"],
        ])

    async def test_ignore_unrelated_pages_and_login_controls(self):
        page = await self.context.new_page()
        self.pages[HOME] = FORM
        self.pages[TRADE] = FORM + LOGIN
        for url in (OUTSIDE, HOME, TRADE):
            with self.subTest(url=url):
                await page.goto(url)
                for action in ("fill", "query", "export"):
                    self.assertEqual(await browser.invoke(page.main_frame, action), "outside")
                self.assertEqual(await page.evaluate(
                    '["a","b","kind"].map(id => document.getElementById(id).value)'
                ), ["", "", "spend"])
                self.assertEqual(await page.evaluate("steps"), [])
        self.assertNotIn(EXPORT, self.urls)


if __name__ == "__main__":
    unittest.main()
