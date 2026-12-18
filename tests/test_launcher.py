"""Exercise the desktop flow without opening the network or a visible window."""
import tempfile
import time
import tkinter as tk
import unittest
from pathlib import Path
from unittest.mock import patch

from openpyxl import Workbook

from campus_card import ui


class LauncherTest(unittest.TestCase):
    def setUp(self):
        try:
            self.root = tk.Tk()
        except tk.TclError:
            self.skipTest("Tk requires a graphical session")
        self.root.withdraw()
        self.addCleanup(self.root.destroy)
        self.addCleanup(self.cancel_callbacks)
        self.app = ui.App(self.root)
        self.app.dest = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.open = self.enterContext(patch.object(ui, "open_local", return_value=True))
        self.message = self.enterContext(patch.object(ui.messagebox, "showinfo"))

    def cancel_callbacks(self):
        # An interpreter can still have scheduled callbacks when a synthetic
        # session finishes before its first normal polling interval.
        for timer in self.root.tk.splitlist(self.root.tk.call("after", "info")):
            self.root.after_cancel(timer)

    def labels(self):
        return "\n".join(str(el["text"]) for el in self.app.frame.winfo_children()
                         if "text" in el.keys())

    def assert_phone_notice(self):
        body = self.labels().replace("\n", "")
        self.assertIn("手机请用浏览器打开 HTML", body)
        self.assertIn("别用微信文件预览，否则动画和互动会失效", body)
        banner = [w for w in self.app.frame.winfo_children()
                  if isinstance(w, tk.Label) and w["text"] == ui.PHONE_TITLE]
        self.assertEqual(len(banner), 1)
        self.assertEqual(banner[0]["bg"], ui.GOLD)
        self.assertEqual(banner[0]["fg"], ui.NAVY)

    def process(self, path):
        self.app.begin(path)
        limit = time.monotonic() + 10
        while self.app.active and time.monotonic() < limit:
            self.root.update()
            time.sleep(.04)
        self.assertFalse(self.app.active)

    def test_consent_and_offline_open(self):
        self.assertIn("同意并打开校园卡官网", self.labels())
        self.assert_phone_notice()
        for phrase in ("打开浏览器", "校园网账号登录", "自动跳转", "EXCEL导出", "手动下载",
                       "右下方「导入 Excel」", "本机离线生成", "不会上传账单",
                       "不收集或保存密码、验证码和登录令牌"):
            self.assertIn(phrase, self.labels())
        self.assertFalse(self.app.active)
        self.open.assert_not_called()
        source = self.app.dest / "synthetic.xlsx"
        book = Workbook()
        sheet = book.active
        sheet.append(["交易地点", "交易金额", "交易时间", "交易事件"])
        sheet.append(["模拟食堂", "5.00", "2026-02-21 12:30:00", "持卡人消费"])
        sheet.append(["模拟食堂", "7.00", "2026-10-25 12:30:00", "持卡人消费"])
        book.save(source)
        book.close()
        before = source.read_bytes()
        self.process(source)
        self.assertEqual(source.read_bytes(), before)
        self.message.assert_not_called()
        self.open.assert_called_once_with(self.app.report)
        self.assertTrue(self.app.report.is_file())
        self.assertIn("02/21 至 10/25", self.labels())
        self.assertIn("打开保存文件夹", self.labels())
        self.assert_phone_notice()
        for phrase in ("上滑看下一页", "下滑回上一页", "顶部", "「保存图片」", "当前页",
                       "相册", "长按图片保存", "朋友圈", "只传给自己"):
            self.assertIn(phrase, self.labels())
            self.assertIn(phrase, ui.GUIDE)
        for phrase in ("HTML 不加密", "只传给自己", "保存图片", "发朋友圈前"):
            self.assertIn(phrase, ui.PRIVACY)
        first = self.app.report
        self.app.welcome()
        self.process(source)
        self.assertNotEqual(first, self.app.report)
        self.assertEqual(first.read_bytes(), self.app.report.read_bytes())

    def test_phone_instructions_fit_at_different_scales(self):
        # Simulate a short laptop display and several Windows DPI settings.
        # Measure the requested text size even though the test window is hidden.
        self.app.dest = Path("模拟超长中文保存目录" * 11)
        report = self.app.dest / "年报.html"
        for zoom in (.70, .84, 1, 1.25, 1.50, 2):
            self.app.zoom = zoom
            for screen in ("welcome", "done"):
                with self.subTest(zoom=zoom, screen=screen):
                    if screen == "welcome":
                        self.app.welcome()
                    else:
                        self.app.done((report, 39001, 3107, 7892, "01/01", "12/31"))
                    self.root.update_idletasks()
                    self.assert_phone_notice()
                    for widget in self.app.frame.winfo_children():
                        if not isinstance(widget, (tk.Label, tk.Button)) or not widget["text"]:
                            continue
                        box = widget.place_info()
                        self.assertLessEqual(widget.winfo_reqwidth(), int(box["width"]), widget["text"])
                        self.assertLessEqual(widget.winfo_reqheight(), int(box["height"]), widget["text"])

    def test_invalid_file_remains_private(self):
        path = self.app.dest / "private-name.xlsx"
        path.write_bytes(b"not a workbook")
        self.process(path)
        self.assertNotIn(path.name, repr(self.message.call_args))
        self.message.assert_called_once()
        self.open.assert_not_called()
        self.assertFalse(list(self.app.dest.glob("*.html")))
        self.assertIn("导入 Excel", self.labels())

    def start_browser_flow(self):
        # Keep tests local, including when a real graphical desktop is present.
        self.enterContext(patch.object(tk.Toplevel, "deiconify"))
        with patch.object(ui.threading.Thread, "start"):
            self.app.begin(None)
        self.assertIn("选择已下载的 Excel", self.labels())
        self.assertIsNone(self.app.manual_hint)
        self.assertEqual(str(self.app.browser_buttons["import"]["state"]), "disabled")

    def update(self, code, message):
        self.app.events.put((code, message))
        with patch.object(self.root, "after"):
            self.app.poll()

    def test_manual_tip_and_download_states(self):
        self.start_browser_flow()
        self.update("query", "正在查询。")
        self.assertIn("查询", self.app.phase["text"])
        self.update("export", "正在尝试导出。")
        self.assertIn("尝试", self.app.phase["text"])
        self.assertNotIn("已收到", self.labels())
        self.assertIsNone(self.app.manual_hint)
        self.update("manual", "请核对 2026/01/01 至 2026/12/31，查询后点 EXCEL导出。")
        self.assertIn("先确认查询条件", self.app.phase["text"])
        self.update("manual", "暂未收到 Excel，请点 EXCEL导出。")
        tip = self.app.manual_hint
        self.assertTrue(tip.wm_overrideredirect())
        self.assertTrue(tip.attributes("-topmost"))
        self.assertIsNone(self.root.grab_current())
        self.assertEqual(self.root.state(), "withdrawn")
        body = next(w for w in tip.winfo_children() if isinstance(w, tk.Frame))
        words = " ".join(w["text"] for w in body.winfo_children())
        self.assertIn("在交易页点紫色「EXCEL导出」", words)
        self.assertIn("先确认", words)
        self.assertLess(tip.winfo_reqwidth(), tip.winfo_screenwidth())
        self.assertLess(tip.winfo_reqheight(), self.app.px(110))
        next(w for w in tip.winfo_children() if isinstance(w, tk.Button)).invoke()
        self.assertIsNone(self.app.manual_hint)
        self.assertFalse(tip.winfo_exists())
        self.assertTrue(self.app.active)
        self.assertTrue(self.app.commands.empty())
        self.message.assert_not_called()

        msg = "请到服务大厅打开交易记录查询。"
        self.update("manual", msg)
        tip = self.app.manual_hint
        self.assertIn(msg, self.labels())
        self.assertTrue(any(w["text"] == msg for frame in tip.winfo_children()
                            for w in frame.winfo_children() if isinstance(w, tk.Label)))
        self.app.browser_buttons["retry"].invoke()
        self.assertEqual(self.app.commands.get_nowait(), "retry")
        self.assertIsNone(self.app.manual_hint)
        self.update("manual", "请点 EXCEL导出。")
        self.update("download", "正在检查文件。")
        self.assertIsNone(self.app.manual_hint)
        self.assertIn("已收到", self.app.phase["text"])
        self.assertTrue(all(str(btn["state"]) == "disabled"
                            for btn in self.app.browser_buttons.values()))
        self.assertEqual(str(self.app.cancel_button["state"]), "normal")
        self.update("generate", "保存到本机。")
        self.assertEqual(str(self.app.cancel_button["state"]), "disabled")
        self.assertIsNone(self.app.manual_hint)

    def test_choose_an_existing_download_without_restart(self):
        self.start_browser_flow()
        self.update("manual", "请点 EXCEL导出。")
        select = self.app.browser_buttons["import"]
        with patch.object(ui.filedialog, "askopenfilename", return_value="") as picker:
            select.invoke()
        self.assertTrue(self.app.commands.empty())
        self.assertTrue(self.app.active)
        self.assertIn("*.xls", picker.call_args.kwargs["filetypes"][0][1].split())
        self.assertIn("*.xlsx", picker.call_args.kwargs["filetypes"][0][1].split())
        self.assertEqual(str(select["state"]), "normal")

        path = self.app.dest / "自选目录" / "模拟交易.xls"
        with patch.object(ui.filedialog, "askopenfilename", return_value=str(path)):
            select.invoke()
        self.assertEqual(self.app.commands.get_nowait(), ("import", path))
        self.assertEqual(str(select["state"]), "disabled")
        self.assertEqual(str(self.app.cancel_button["state"]), "normal")
        self.assertTrue(self.app.active)
        self.assertIsNone(self.app.manual_hint)
        self.update("manual", "请重新选择账单。")
        self.assertEqual(str(select["state"]), "normal")
        self.app.cancel_button.invoke()
        self.assertIsNone(self.app.manual_hint)
        self.assertTrue(self.app.stop.is_set())
        self.update("manual", "迟到的 EXCEL导出 提示")
        self.assertIsNone(self.app.manual_hint)
        self.update("cancel", None)
        self.assertIn("导入 Excel", self.labels())
        self.assertNotIn("选择已下载的 Excel", self.labels())

    def test_download_arriving_while_choosing_has_priority(self):
        self.start_browser_flow()
        self.update("export", "正在尝试导出。")

        def download_during_picker(**_):
            self.update("download", "已接收下载。")
            return str(self.app.dest / "临时选择.xlsx")

        with patch.object(ui.filedialog, "askopenfilename", side_effect=download_during_picker):
            self.app.browser_buttons["import"].invoke()
        self.assertTrue(self.app.commands.empty())
        self.assertEqual(self.app.stage, "download")
        self.assertIsNone(self.app.manual_hint)

    def test_teardown_removes_manual_tip(self):
        self.start_browser_flow()
        self.update("manual", "确认官网页面。")
        self.update("done", (self.app.dest / "模拟报告.html", 1, 0, 0, "06/15", "06/15"))
        self.assertIsNone(self.app.manual_hint)
        self.app.welcome()
        self.start_browser_flow()
        self.update("manual", "请点 EXCEL导出。")
        self.app.close()
        self.assertTrue(self.app.stop.is_set())
        self.assertIsNone(self.app.manual_hint)

