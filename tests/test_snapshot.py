"""Exercise the actual offline image export without capturing personal information."""
import re
import struct
import tempfile
import unittest
from pathlib import Path

from campus_card.render import build_html

try:
    from playwright.sync_api import Error as PlaywrightError, sync_playwright
except ImportError:
    sync_playwright = None


@unittest.skipIf(sync_playwright is None, "Playwright is not installed")
class SnapshotTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(temp.cleanup)
        path = Path(temp.name, "demo.html")
        cls.url = path.as_uri()
        places = ["桃李园", "清芬园", "清青快餐", "南区楼宇"] + [f"虚构商户{i}" for i in range(38)]
        path.write_text(build_html({
            "places": places,
            "raw": [[f"050112{i:02d}00", i, 800 + i, 50000 - i * 900] for i in range(len(places))],
            "recharges": [],
        }), encoding="utf-8")
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        for channel in ("chrome", "msedge"):
            try:
                cls.browser = pw.chromium.launch(channel=channel, headless=True)
            except PlaywrightError as exc:
                if not re.search(r"not found|not installed|doesn't exist", str(exc), re.I):
                    raise
            else:
                cls.addClassCleanup(cls.browser.close)
                return
        raise unittest.SkipTest("Install Chrome or Edge to test image export")

    def open_report(self, mobile=True, **options):
        ctx = self.browser.new_context(
            offline=True, service_workers="block", reduced_motion="reduce",
            has_touch=mobile, is_mobile=mobile,
            viewport={"width": 390, "height": 844} if mobile else {"width": 1366, "height": 768},
            **options,
        )
        self.addCleanup(ctx.close)
        problems = []
        self.addCleanup(self.assertEqual, problems, [])
        page = ctx.new_page()
        page.set_default_timeout(12000)
        page.on("pageerror", lambda e: problems.append(str(e)))
        ctx.on("request", lambda r: problems.append(r.url[:80])
               if r.url != self.url and not r.url.startswith(("blob:", "data:", "about:")) else None)
        page.goto(self.url)
        return page

    def test_browser_notice_works_even_without_javascript(self):
        page = self.open_report(java_script_enabled=False)
        self.assertTrue(page.locator("#openGuide").is_visible())
        self.assertIn("浏览器", page.locator("#openGuide").inner_text())
        self.assertFalse(page.locator("#continueReading").is_visible())
        page = self.open_report(user_agent="MicroMessenger/8.0")
        self.assertIn("微信", page.locator("#openGuide").inner_text())
        page.locator("#continueReading").click()
        self.assertFalse(page.locator("#openGuide").is_visible())
        self.assertTrue(page.locator(".openReminder").is_visible())

    def test_download_actual_png_and_long_page(self):
        page = self.open_report()
        page.evaluate("go(lastTrack)")
        page.locator("#capture").click()
        img = page.locator("#photoPreview")
        img.wait_for(state="visible")
        self.assertEqual(img.evaluate("i=>[i.naturalWidth,i.naturalHeight]"), [1080, 1440])
        with page.expect_download() as info:
            page.locator("#photoSave").click()
        download = info.value
        self.assertIn("消费金额总榜", download.suggested_filename)
        with download.path().open("rb") as f:
            header = f.read(24)
        self.assertEqual(header[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual(struct.unpack(">II", header[16:]), (1080, 1440))
        page.locator("#photoFull").click()
        img.wait_for(state="visible")
        self.assertGreater(img.evaluate("i=>i.naturalHeight/i.naturalWidth"), 844/390)
        self.assertTrue(page.evaluate("""() => {
          const img = document.querySelector('#photoPreview');
          const c = document.createElement('canvas');
          c.width = 100; c.height = 200;
          const ctx = c.getContext('2d');
          ctx.drawImage(img,0,0,100,200);
          return ctx.getImageData(98,198,1,1).data[3] === 255;
        }"""))
        page.keyboard.press("Escape")
        page.locator(".photoPanel").wait_for(state="detached")
        self.assertEqual(page.locator("iframe").count(), 0)

    def test_sharing_only_passes_selected_image_on_explicit_click(self):
        page = self.open_report()
        page.evaluate("""() => {
          window.sent = [];
          Object.defineProperty(navigator, 'canShare', {value: () => true});
          Object.defineProperty(navigator, 'share', {value: async data => {
            window.sent.push([Object.keys(data), data.files.length, data.files[0].type, data.files[0].name])
          }});
          go(titles.indexOf("食堂集章册"))
        }""")
        page.locator("#capture").click()
        page.locator("#photoShare").wait_for(state="visible")
        self.assertEqual(page.evaluate("sent"), [])
        page.locator("#photoShare").click()
        sent = page.evaluate("sent")
        self.assertEqual(sent[0][:3], [["files"], 1, "image/png"])
        self.assertIn("食堂集章册", sent[0][3])
        self.assertNotIn("虚构商户", sent[0][3])

    def test_desktop_cover_poster_and_rapid_changes(self):
        page = self.open_report(mobile=False)
        self.assertFalse(page.locator("#openGuide").is_visible())
        self.assertNotIn("虚构商户", page.evaluate("chapterPhotos.readChapter().content.innerText"))
        page.locator("#capture").click()
        page.locator("#photoFull").click()
        img = page.locator("#photoPreview")
        img.wait_for(state="visible")
        self.assertGreater(img.evaluate("i=>i.naturalWidth/i.naturalHeight"), 1.7)
        page.evaluate("go(lastTrack-1)")
        page.locator("#capture").click()
        img.wait_for(state="visible")
        self.assertEqual(img.evaluate("i=>[i.naturalWidth,i.naturalHeight]"), [1080, 1440])
        self.assertIn("我的年度海报", page.locator("#photoSave").get_attribute("download"))
        self.assertEqual(page.locator("iframe").count(), 0)


if __name__ == "__main__":
    unittest.main()
