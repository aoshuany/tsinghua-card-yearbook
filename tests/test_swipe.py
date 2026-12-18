"""Offline, synthetic reports with browser-dispatched touch input and native scrolling."""
import re
import tempfile
import unittest
from pathlib import Path

from campus_card.render import build_html

try:
    from playwright.sync_api import Error as PlaywrightError, sync_playwright
except ImportError:
    sync_playwright = None


@unittest.skipIf(sync_playwright is None, "Playwright is not installed")
class SwipeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(temp.cleanup)
        cls.report = Path(temp.name, "touch.html")
        places = ["融园", "清芬园", "桃李园", "双清园", "观畴园"] + [f"模拟商店{i}" for i in range(36)]
        cls.report.write_text(build_html({
            "places": places,
            "raw": [[f"020112{i:02d}11", i, 100 + i * 50, None] for i in range(len(places))],
            "recharges": [],
        }), encoding="utf-8")
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        for channel in ("chrome", "msedge"):
            try:
                cls.browser = pw.chromium.launch(
                    channel=channel, headless=True,
                    args=["--mute-audio", "--disable-background-networking"],
                )
            except PlaywrightError as exc:
                if not re.search(r"not found|not installed|doesn't exist", str(exc), re.I):
                    raise
            else:
                cls.addClassCleanup(cls.browser.close)
                return
        raise unittest.SkipTest("Install Chrome or Microsoft Edge to test mobile gestures")

    def open_report(self, *, mobile=True, motion=False):
        context = self.browser.new_context(
            is_mobile=mobile, has_touch=mobile, offline=True, service_workers="block",
            viewport={"width": 390, "height": 844} if mobile else {"width": 1280, "height": 800},
            reduced_motion="no-preference" if motion else "reduce",
        )
        self.addCleanup(context.close)
        errors = []
        self.addCleanup(self.assertEqual, errors, [])
        self.page = page = context.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
        page.set_default_timeout(3500)
        self.input = context.new_cdp_session(page)
        page.goto(self.report.as_uri())
        self.assert_scene(0)
        return page

    def assert_scene(self, index):
        self.assertEqual(self.page.locator("body").get_attribute("data-scene"), str(index))

    def swipe(self, x1, y1, x2, y2, *, cancel=False):
        # A JS TouchEvent alone cannot exercise Chromium's native panning or inertia.
        def send(kind, points):
            self.input.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})

        send("touchStart", [{"x": x1, "y": y1, "id": 0}])
        for step in range(1, 9):
            x = round(x1 + (x2 - x1) * step / 8)
            y = round(y1 + (y2 - y1) * step / 8)
            send("touchMove", [{"x": x, "y": y, "id": 0}])
        send("touchCancel" if cancel else "touchEnd", [])
        self.page.wait_for_timeout(75)

    def test_only_vertical_swipes_turn_a_page(self):
        page = self.open_report()
        self.swipe(340, 470, 40, 470)
        self.swipe(45, 490, 350, 380)
        self.swipe(150, 520, 145, 500)
        self.swipe(165, 570, 165, 230, cancel=True)
        self.assert_scene(0)
        self.swipe(170, 580, 162, 240)
        self.assert_scene(1)
        self.assertEqual(page.locator("#page").evaluate("el => el.getAnimations().length"), 0)
        self.swipe(35, 290, 350, 295)
        self.assert_scene(1)
        self.swipe(100, 220, 105, 560)
        self.assert_scene(0)

    def test_long_report_scrolls_before_turning(self):
        page = self.open_report()
        last = page.evaluate("() => {go(lastTrack);return lastTrack}")
        self.assertGreater(page.evaluate("page.scrollHeight - page.clientHeight"), 300)
        self.swipe(140, 580, 140, 290)
        page.wait_for_function("page.scrollTop > 0")
        self.assert_scene(last)
        # Begin just shy of the top and fling past it. Inertia must not turn a page.
        page.wait_for_timeout(500)
        page.evaluate("page.scrollTop = 75")
        self.swipe(140, 290, 140, 600)
        page.wait_for_function("page.scrollTop < 2")
        page.wait_for_timeout(250)
        self.assert_scene(last)
        self.swipe(140, 290, 140, 600)
        self.assert_scene(last - 1)

    def test_nested_scroll_and_second_swipe_at_edge(self):
        page = self.open_report()
        # Constrain a real report list so its own scroll range can be tested
        # independently of the enclosing page, regardless of responsive styles.
        page.evaluate("""() => {
            go(3);
            const list = document.querySelector('.ranking');
            page.replaceChildren(list);
            list.style.cssText = 'height:320px;overflow-y:auto;display:block';
            for (const row of list.children) row.style.height = '100px';
        }""")
        listing = page.locator(".ranking")
        self.assertEqual(page.evaluate("page.scrollHeight - page.clientHeight"), 0)
        self.assertGreater(listing.evaluate("el => el.scrollHeight - el.clientHeight"), 100)
        y = round(listing.bounding_box()["y"])
        self.swipe(180, y + 292, 180, y + 30)
        page.wait_for_function("""() => {
            const el = document.querySelector('.ranking');
            return el && el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
        }""")
        self.assert_scene(3)
        self.assertFalse(page.locator("#dialog").is_visible())
        self.swipe(180, y + 292, 180, y + 30)
        self.assert_scene(4)

    def test_slider_and_open_dialog_are_not_page_gestures(self):
        page = self.open_report()
        change = page.evaluate("() => {go(drawer.indexOf(smallMoney));return pos}")
        slider = page.locator("#limit")
        slider.scroll_into_view_if_needed()
        box = slider.bounding_box()
        x, y = round(box["x"]), round(box["y"] + box["height"] / 2)
        old = slider.input_value()
        self.swipe(x + 12, y, x + round(box["width"]) - 12, y)
        self.assertNotEqual(slider.input_value(), old)
        self.swipe(x + 60, y, x + 60, y - 155)
        self.assert_scene(change)
        page.locator("#menu").tap()
        self.assertTrue(page.locator("#dialog").is_visible())
        self.swipe(190, 620, 190, 300)
        page.wait_for_function("document.getElementById('dcontent').scrollTop > 0")
        self.assert_scene(change)
        self.assertTrue(page.locator("#dialog").is_visible())
        page.locator("#dialog .dtop button").tap()
        self.assertFalse(page.locator("#dialog").is_visible())

    def test_mobile_animation_and_desktop_controls(self):
        page = self.open_report(motion=True)
        for target, sign in ((1, 1), (0, -1)):
            delta = page.evaluate("""target => {
                go(target);
                const frames = page.getAnimations()[0].effect.getKeyframes();
                const matrix = new DOMMatrix(frames[0].transform);
                return [matrix.m41, matrix.m42];
            }""", target)
            self.assertEqual(delta[0], 0)
            self.assertGreater(delta[1] * sign, 0)
        desktop = self.open_report(mobile=False, motion=True)
        desktop.keyboard.press("ArrowRight")
        self.assert_scene(1)
        self.assertEqual(desktop.locator("#page").evaluate("el => el.getAnimations().length"), 0)
        desktop.keyboard.press("ArrowLeft")
        self.assert_scene(0)
        desktop.wait_for_timeout(550)
        desktop.mouse.wheel(0, 180)
        desktop.locator('body[data-scene="1"]').wait_for()


if __name__ == "__main__":
    unittest.main()
