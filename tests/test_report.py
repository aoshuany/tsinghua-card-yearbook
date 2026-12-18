"""Exercise the standalone report with synthetic ledger data only."""
import json
import re
import tempfile
import unittest
from collections import Counter
from pathlib import Path

from campus_card.ledger import LedgerError
from campus_card.render import build_html

try:
    from playwright.sync_api import Error as PlaywrightError, sync_playwright
except ImportError:
    sync_playwright = None


# Spending rows are [MMDDhhmmss, place index, cents, remaining cents].
# The unique labels also let us detect one report leaking into another.
SINGLE = {
    "places": ["融园食堂"],
    "raw": [["0226071309", 0, 687, None]],
    "recharges": [],
}
MIXED = {
    "places": ["清青快餐", "清芬园", "学生公寓88号楼", "荷园", "模拟花房乙"],
    "raw": [
        ["0313201221", 0, 735, 9265],
        ["0313202400", 1, 1260, 8005],
        ["0313212122", 2, 125, 7880],
        ["0810201221", 3, 735, 7145],
        ["0810220509", 2, 63, 7082],
        ["0811094500", 4, 419, 6663],
        ["0811104700", 1, 82, 6581],
        ["0811121234", 3, 895, 5686],
    ],
    "recharges": [["0313201200", 7500, 10000]],
}
NO_DINING = {
    "places": ["模拟琴房丙", "学生公寓88号楼洗衣", "模拟文具店丙"],
    "raw": [
        ["0615091623", 0, 129, None],
        ["0615143725", 1, 375, None],
        ["0616100823", 2, 634, None],
        ["0617104357", 0, 688, None],
    ],
    "recharges": [],
}
CASES = (SINGLE, MIXED, NO_DINING)


class StandaloneHTMLTests(unittest.TestCase):
    def test_only_the_requested_ledger_is_embedded(self):
        for data in CASES:
            with self.subTest(places=data["places"]):
                html = build_html(dict(data, ignored_identity="NEVER_EXPORT_THIS_FIELD"))
                self.assertTrue(html.startswith("<!DOCTYPE html>"))
                self.assertTrue("connect-src 'none'" in html)
                self.assertGreaterEqual(html.count("data:image/png;base64,"), 3)
                self.assertFalse(re.search(r"@@[\w.]+@@|<script\b[^>]*\bsrc\s*=", html))
                self.assertFalse("NEVER_EXPORT_THIS_FIELD" in html)
                match = re.search(r"const\s*\{places,raw,recharges:chargeRows\}=(.+?);", html)
                self.assertIsNotNone(match)
                self.assertEqual(json.loads(match[1]), data)
                for other in CASES:
                    if other is data:
                        continue
                    # The official directory is common to all reports. Check private
                    # transaction markers instead of names from the directory.
                    stamp = other["raw"][0][0]
                    self.assertFalse(stamp in html, f"Foreign transaction {stamp}")

    def test_empty_or_unsafe_ledger_is_rejected(self):
        for bad in (dict(SINGLE, raw=[]), dict(SINGLE, places=["</script>"])):
            with self.subTest(data=bad), self.assertRaises(LedgerError):
                build_html(bad)


def money(cents):
    return f"¥{cents // 100:,}.{cents % 100:02d}"


@unittest.skipIf(sync_playwright is None, "Playwright is not installed")
class OfflineBrowserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        driver = sync_playwright().start()
        cls.addClassCleanup(driver.stop)
        for channel in ("chrome", "msedge"):
            try:
                cls.browser = driver.chromium.launch(
                    channel=channel, headless=True,
                    args=["--mute-audio", "--disable-background-networking"],
                )
            except PlaywrightError as error:
                if not re.search(r"not found|not installed|doesn't exist", str(error), re.I):
                    raise
            else:
                cls.addClassCleanup(cls.browser.close)
                return
        raise unittest.SkipTest("Install Chrome or Microsoft Edge for offline browser tests")

    def open_report(self, data):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        path = Path(folder.name, "report.html")
        path.write_text(build_html(data), encoding="utf-8")
        context = self.browser.new_context(
            offline=True, service_workers="block", reduced_motion="reduce",
            viewport={"width": 1280, "height": 800},
        )
        self.addCleanup(context.close)
        page = context.new_page()
        page.set_default_timeout(4000)
        problems = []

        def check_request(request):
            url = request.url
            if url != path.as_uri() and not url.startswith(("data:", "blob:")):
                problems.append("External request " + url[:160])

        context.on("request", check_request)
        page.on("pageerror", lambda error: problems.append(str(error)))
        page.on("console", lambda msg: problems.append(msg.text) if msg.type == "error" else None)
        self.addCleanup(self.assertEqual, problems, [])
        page.goto(path.as_uri())
        self.assertTrue(page.locator("#page .intro").is_visible())
        self.assertEqual(page.locator("#page .intro p strong").inner_text(), str(len(data["raw"])))
        return page

    def navigate(self, page, data, count):
        page.locator("#menu").click()
        buttons = page.locator("#dcontent .catalog button")
        self.assertEqual(buttons.count(), count)
        names = buttons.evaluate_all(
            "buttons => buttons.map(b => b.childNodes[1].textContent.trim())"
        )
        self.assertEqual(names[0], "专辑封面")
        self.assertEqual(names[-1], "消费金额总榜")
        self.assertIn("记忆挑战", names)
        self.assertIn("食堂集章册", names)
        buttons.nth(1).click()
        self.assertEqual(page.locator(".seek button").count(), count - 1)
        self.assertEqual(page.locator(".summary .total").text_content(),
                         money(sum(row[2] for row in data["raw"])))
        # Exercise the same forward button on every track. An omitted optional
        # track must not shift the quiz, poster or final chart out of reach.
        for index, name in enumerate(names[1:], 1):
            with self.subTest(track=name):
                self.assertEqual(page.locator("body").get_attribute("data-scene"), str(index))
                self.assertEqual(page.locator(".track span").last.inner_text(), name)
                content = page.locator("#page").inner_text()
                self.assertTrue(content.strip())
                self.assertNotRegex(content, r"NaN|undefined|Infinity|\[object Object\]")
                self.assertNotRegex(content, r"加长版|本次新增|新增\d+页")
                if name == "我的年度海报":
                    canvas = page.locator("#poster")
                    self.assertTrue(canvas.evaluate(
                        "c => c.getContext('2d').getImageData(1, 1, 1, 1).data[3] > 0"
                    ))
                if name == "记忆挑战":
                    self.assertEqual(page.locator(".options button").count(), 3)
                if index < count - 1:
                    page.locator(".forward").click()
        return names

    def check_ranking(self, page, data):
        totals, counts = Counter(), Counter()
        for _, index, amount, _ in data["raw"]:
            name = data["places"][index]
            totals[name] += amount
            counts[name] += 1
        self.assertEqual(page.locator(".chartStat b").inner_text(), money(sum(totals.values())))
        rows = page.locator(".chartPlaces button")
        actual = rows.evaluate_all("""rows => rows.map(row =>
            ['i', 'b', 'span', 'strong'].map(s => row.querySelector(s).textContent.trim()))""")
        expected = [[f"{i:02d}", name, f"{counts[name]} 笔", money(value)]
                    for i, (name, value) in enumerate(totals.most_common(), 1)]
        self.assertEqual(actual, expected)
        # The most expensive place can have several purchases. Its detail must
        # open the original day's complete receipt, even after a merged view.
        rows.first.click()
        self.assertIn(expected[0][1], page.locator("#dialogTitle").inner_text())
        records = page.locator("#dcontent .tinyrow")
        self.assertEqual(records.count(), counts[expected[0][1]])
        records.first.click()
        day = next(r[0][:4] for r in data["raw"] if data["places"][r[1]] == expected[0][1])
        self.assertEqual(page.locator("#dcontent .due strong").inner_text(),
                         money(sum(r[2] for r in data["raw"] if r[0].startswith(day))))
        page.keyboard.press("Escape")

    def test_single_transaction(self):
        page = self.open_report(SINGLE)
        names = self.navigate(page, SINGLE, 23)
        self.assertIn("定格这一秒", names)
        self.assertIn("第 1 声回响", names)
        for title in ("洗澡热水", "楼上楼下", "食堂也有饭搭子"):
            self.assertNotIn(title, names)
        self.check_ranking(page, SINGLE)
        page.locator(".forward").click()
        self.assertTrue(page.locator(".intro").is_visible())

    def test_all_tracks_and_dining_merge(self):
        page = self.open_report(MIXED)
        names = self.navigate(page, MIXED, 26)
        self.assertIn("同一秒的巧合", names)
        self.assertIn("食堂也有饭搭子", names)
        self.assertIn("7.35元巡演", names)
        self.check_ranking(page, MIXED)

        def jump(name):
            page.locator("#menu").click()
            page.locator("#dcontent .catalog button").nth(names.index(name)).click()

        jump("洗澡热水")
        self.assertEqual(page.locator("#waterCost").inner_text(), "1.88 元")
        jump("食堂集章册")
        self.assertEqual(page.locator(".imprints button").count(), 17)
        self.assertEqual(page.locator(".imprints button.inked").count(), 2)
        jump("楼上楼下")
        rows = page.locator("#roofBoth button.roofRow")
        self.assertEqual(rows.count(), 2)
        self.assertIn("清芬园", rows.first.inner_text())
        self.assertIn("¥20.77", rows.first.inner_text())
        page.locator("#roofBoth .chips button").first.click()
        self.assertEqual(rows.count(), 3)
        self.assertIn("荷园", rows.first.inner_text())
        self.assertIn("清青快餐", rows.last.inner_text())
        jump("消费金额总榜")
        self.check_ranking(page, MIXED)

    def test_no_dining_no_water(self):
        page = self.open_report(NO_DINING)
        names = self.navigate(page, NO_DINING, 20)
        self.assertIn("常去的地方", names)
        self.assertIn("最接近的时刻", names)
        for title in ("餐饮排行榜", "洗澡热水", "楼上楼下", "食堂排位赛", "一周吃哪家"):
            self.assertNotIn(title, names)
        self.assertFalse(any(name.endswith("元巡演") for name in names))
        self.check_ranking(page, NO_DINING)


if __name__ == "__main__":
    unittest.main()
