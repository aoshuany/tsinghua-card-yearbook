"""Synthetic ledgers only. No exported workbook is required for these tests."""
import io
import re
import struct
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from datetime import datetime
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

from openpyxl import Workbook
from openpyxl.utils.datetime import MAC_EPOCH, to_excel

from campus_card.ledger import LedgerError, MAX_BYTES, parse_ledger


HEADER = ["交易地点", "交易金额（元）", "交易时间", "交易事件", "余额（元）"]
TIME = "2026-02-01 03:04:05"


def _biff8(rows):
    """Create a minimal Excel 97 workbook stream with a sheet of text cells."""
    def record(code, data=b""):
        return struct.pack("<HH", code, len(data)) + data

    def bof(kind):
        return record(0x809, struct.pack("<4HII", 0x600, kind, 0x0DBB, 0x07CC, 0, 6))

    def workbook(offset):
        bounds = struct.pack("<IBBBB", offset, 0, 0, 1, 0) + b"S"
        return bof(5) + record(0x85, bounds) + record(0xA)

    buf = workbook(len(workbook(0))) + bof(0x10)
    for r, row in enumerate(rows):
        for c, val in enumerate(row):
            cell = struct.pack("<4HB", r, c, 0, len(val), 1)
            buf += record(0x204, cell + val.encode("utf-16le"))
    return buf + record(0xA)


class LedgerTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.file = Path(directory.name) / "sample.xlsx"

    def workbook(self, *sheets, mac=False):
        book = Workbook()
        book.remove(book.active)
        if mac:
            book.epoch = MAC_EPOCH
        for rows in sheets:
            sheet = book.create_sheet()
            for row in rows:
                sheet.append(row)
        book.save(self.file)
        book.close()

    def test_misleading_dimensions_and_mixed_events(self):
        self.workbook([
            ["校园卡流水"], ["测试身份 999888777"], HEADER,
            ["甲园", "¥1.09", "2026-03-02 00:00:00", "持卡人消费", "1.00"],
            ["手机", "1,000.00", TIME, "微信充值", 1200],
            ["银行", 10, TIME, "中行圈存", 1210],
            ["乙园", 0.10, TIME, "离线码在线消费", 1209.90],
            ["甲园", "0.60", TIME, "脱机流水上传", "1209.30"],
            ["甲园", "0.60", TIME, "脱机流水上传", "1208.70"],
            [], HEADER, ["合计", 10], ["共 6 条"],
        ])
        with ZipFile(self.file) as z:
            parts = {p: z.read(p) for p in z.namelist()}
        sheet = "xl/worksheets/sheet1.xml"
        parts[sheet] = re.sub(b'ref="A1:E[0-9]+"', b'ref="A1:A1"', parts[sheet])
        with ZipFile(self.file, "w", ZIP_DEFLATED) as z:
            for name, body in parts.items():
                z.writestr(name, body)
        self.assertEqual(parse_ledger(self.file), {
            "places": ["乙园", "甲园"],
            "raw": [
                ["0201030405", 0, 10, 120990],
                ["0201030405", 1, 60, 120930],
                ["0201030405", 1, 60, 120870],
                ["0302000000", 1, 109, 100],
            ],
            "recharges": [["0201030405", 100000, 120000], ["0201030405", 1000, 121000]],
            "skipped": 0,
        })

    def test_reversals_failures_other_years_and_malformed_values(self):
        self.workbook([
            HEADER + ["交易状态"],
            ["甲", 1, TIME, "持卡人消费", 23, "成功"],
            ["乙", -2, TIME, "消费退款"],
            ["乙", 2, TIME, "消费冲正"],
            ["乙", 2, TIME, "圈存撤销"],
            ["乙", 2, TIME, "持卡人消费", 0, "失败"],
            ["乙", 1, TIME, "充值退回"],
            ["乙", -1, TIME, "消费"],
            ["乙", 1, TIME, "补助发放"],
            ["乙", 0, TIME, "持卡人消费"],
            ["乙", 0.123, TIME, "持卡人消费"],
            ["乙", "=2+2", TIME, "持卡人消费"],
            ["乙", 1, "2026-02-30", "持卡人消费"],
            ["乙", 1, "2025-12-31", "持卡人消费"],
        ])
        result = parse_ledger(self.file)
        self.assertEqual(result["skipped"], 12)
        self.assertEqual(result["raw"], [["0201030405", 0, 100, 2300]])
        self.assertEqual(result["places"], ["甲"])
        self.assertEqual(result["recharges"], [])
        self.assertEqual(parse_ledger(self.file, 2025)["places"], ["乙"])

    def test_dates_multiple_sheets_cents_and_signed_debits(self):
        dt = datetime(2026, 3, 1, 9, 8, 7)
        self.workbook(
            [["说明页"]],
            [["卡号", "交 易 类 型", " 交易时间 ", "商户名称", "金额 (分)", "卡余额/分"],
             ["P123", "消费", dt, "甲", -256, 444],
             ["P456", "消费", to_excel(dt, MAC_EPOCH), "乙", -44, 400]],
            [["日期说明"], ["消费时间", "收支", "地点", "发生金额"],
             ["2026/3/1 9:08:07", "支出", "丙", 0.6],
             ["2026年3月1日 9:08:07", "支出", "丙", "1.01"],
             ["20260301090807", "支出", "丙", "2"],
             ["2026-03-01T09:08:07.123", "支出", "丙", 3]],
            mac=True,
        )
        result = parse_ledger(self.file)
        self.assertEqual(result["raw"], [
            ["0301090807", 0, 256, 444], ["0301090807", 1, 44, 400],
            ["0301090807", 2, 60, None], ["0301090807", 2, 101, None],
            ["0301090807", 2, 200, None], ["0301090807", 2, 300, None],
        ])

    def test_xls(self):
        path = self.file.with_suffix(".xls")
        path.write_bytes(_biff8([HEADER, ["新园", "4.01", TIME, "持卡人消费", "9.99"]]))
        self.assertEqual(parse_ledger(path)["raw"], [["0201030405", 0, 401, 999]])

    def test_privacy_and_safe_place_names(self):
        bad_name = "口'\"<script> & =、\\$" + chr(96) + "{bad()} 123456789"
        self.workbook([["测试姓名"], HEADER + ["学号"],
                       [bad_name, 1, TIME, "消费", 0, "X123456"],
                       ["书店（B1）-西", 2, TIME, "消费"]])
        stream = io.StringIO()
        with redirect_stdout(stream), redirect_stderr(stream):
            result = parse_ledger(self.file)
        self.assertEqual(stream.getvalue(), "")
        self.assertEqual(result["places"][1], "书店（B1）-西")
        self.assertRegex(result["places"][0], r"^[a-zA-Z0-9\u3400-\u9fff（）· _-]+$")
        for private in ("测试姓名", "X123456", "123456789"):
            self.assertNotIn(private, str(result))

    def test_readable_errors(self):
        self.workbook([["表格名称"], ["余额", "学号"]])
        with self.assertRaisesRegex(LedgerError, "表头"):
            parse_ledger(self.file)
        self.workbook([HEADER, ["银行", "20", TIME, "充值"]])
        with self.assertRaisesRegex(LedgerError, "2026.*消费"):
            parse_ledger(self.file)
        for contents in (b"bad-file", b"PK\x03\x04broken", b"X" * (MAX_BYTES + 1)):
            self.file.write_bytes(contents)
            with self.assertRaises(LedgerError) as caught:
                parse_ledger(self.file)
            self.assertNotIn(str(self.file), str(caught.exception))

    def test_reject_dtd_and_suspicious_compression(self):
        for content in (b'<!DOCTYPE foo [<!ENTITY x "value">]><foo>&x;</foo>',
                        b"<foo>" + b"x" * 1_100_000 + b"</foo>"):
            with ZipFile(self.file, "w", ZIP_DEFLATED) as z:
                z.writestr("xl/workbook.xml", content)
            with self.assertRaises(LedgerError):
                parse_ledger(self.file)


if __name__ == "__main__":
    unittest.main()
