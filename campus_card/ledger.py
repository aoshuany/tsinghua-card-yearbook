"""Read an exported campus card ledger without retaining account information."""
from __future__ import annotations

import re
import unicodedata
import warnings
from contextlib import closing
from datetime import date, datetime
from decimal import Decimal
from io import BytesIO, StringIO
from pathlib import Path
from xml.sax.handler import ContentHandler
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

import openpyxl
import xlrd
from defusedxml.sax import parse as parse_xml
from openpyxl.utils.datetime import MAC_EPOCH, WINDOWS_EPOCH, from_excel


class LedgerError(ValueError):
    """A safe, user-facing description of an import failure."""


MAX_BYTES = 8 * 1024 * 1024
_MAX_EXPANDED = 32 * 1024 * 1024
_MAX_SHEETS, _MAX_ROWS, _MAX_COLS = 32, 50_000, 64
_LIMIT = "工作簿内容过多，请仅导出所需年度的校园卡交易记录。"
_BAD_FILE = "无法读取表格，请使用校园卡系统导出的、未加密的 .xlsx 或 .xls 文件。"
_COLUMNS = {
    "time": {"交易时间", "交易日期时间", "交易日期", "消费时间", "发生时间", "流水时间", "交易日期及时间"},
    "place": {"交易地点", "消费地点", "交易场所", "商户名称", "交易商户", "商户名", "商户", "地点"},
    "event": {"交易事件", "交易类型", "交易名称", "交易类别", "交易项目", "业务类型", "事件名称", "收支类型", "收支"},
    "amount": {"交易金额", "发生金额", "消费金额", "金额", "交易额", "变动金额"},
    "balance": {"余额", "交易余额", "账户余额", "卡余额", "交易后余额", "剩余金额", "可用余额"},
    "status": {"状态", "交易状态", "处理结果", "交易结果"},
}
_FIELDS = {label: key for key, names in _COLUMNS.items() for label in names}
_REVERSED = re.compile(r"退|冲|撤|返还|作废|失败|取消|无效|异常|未成功|待处理|处理中|冻结|拒绝|销账|调账")
_UNSAFE = re.compile(r"[^a-zA-Z0-9\u3400-\u9fff（）· _-]")


def _check_archive(buf):
    """Bound both compressed and inflated data before handing it to Excel readers."""
    with ZipFile(buf) as archive:
        members = archive.infolist()
        names = {entry.filename for entry in members}
        if len(members) > 512 or sum(e.file_size for e in members) > _MAX_EXPANDED:
            raise LedgerError(_LIMIT)
        if len(names) != len(members) or "xl/workbook.xml" not in names:
            raise LedgerError(_BAD_FILE)
        for entry in members:
            if entry.flag_bits & 1 or entry.compress_type not in {ZIP_DEFLATED, ZIP_STORED}:
                raise LedgerError(_BAD_FILE)
            if entry.file_size > max(1024 * 1024, 200 * entry.compress_size):
                raise LedgerError(_LIMIT)
            if entry.filename.lower().endswith((".xml", ".rels")):
                with archive.open(entry) as source:
                    parse_xml(source, ContentHandler(), forbid_dtd=True)
    buf.seek(0)


def _sheets(data):
    if data.startswith(b"PK\x03\x04"):
        buf = BytesIO(data)
        _check_archive(buf)
        book = openpyxl.load_workbook(buf, read_only=True, data_only=True, keep_links=False)
        try:
            if len(book.worksheets) > _MAX_SHEETS:
                raise LedgerError(_LIMIT)
            for sheet in book.worksheets:
                # The campus portal sometimes marks a populated sheet as A1:A1.
                sheet.reset_dimensions()
                yield book.epoch, sheet.iter_rows(values_only=True)
        finally:
            book.close()
    elif data.startswith((b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1", b"\x09\x08")):
        book = xlrd.open_workbook(file_contents=data, on_demand=True, ragged_rows=True,
                                  logfile=StringIO())
        try:
            if book.nsheets > _MAX_SHEETS:
                raise LedgerError(_LIMIT)
            for index in range(book.nsheets):
                sheet = book.sheet_by_index(index)
                if sheet.ncols > _MAX_COLS or sheet.nrows > _MAX_ROWS:
                    raise LedgerError(_LIMIT)
                epoch = MAC_EPOCH if book.datemode else WINDOWS_EPOCH
                yield epoch, (sheet.row_values(i) for i in range(sheet.nrows))
                book.unload_sheet(index)
        finally:
            book.release_resources()
    else:
        raise LedgerError(_BAD_FILE)


def _text(value):
    return "" if value is None else unicodedata.normalize("NFKC", str(value)[:128]).strip()


def _place(value):
    name = " ".join(_text(value).split()).replace("(", "（").replace(")", "）")
    name = _UNSAFE.sub("", name).strip()
    return re.sub(r"[0-9]{7,}", "", name).strip()[:48] or "未标注地点"


def _header(row):
    fields = {}
    for index, value in enumerate(row):
        label = re.sub(r"[\s:]", "", _text(value))
        label = re.sub(r"(\([元分]\)|/[元分])$", "", label)
        if key := _FIELDS.get(label):
            fields[key] = index
            if "分" in _text(value):
                fields[key + "_cents"] = True
    if {"time", "place", "amount", "event"} <= fields.keys():
        return fields
    return None


def _money(value, cents):
    s = _text(value).replace("¥", "").replace("元", "").replace(" ", "").replace("−", "-")
    if not re.fullmatch(r"[+-]?(?:[0-9]{1,10}|[0-9]{1,3}(?:,[0-9]{3}){1,3})(?:\.[0-9]{1,2}0*)?", s):
        return None
    amount = Decimal(s.replace(",", "")) * (1 if cents else 100)
    if abs(amount) <= 100_000_000 and amount == amount.to_integral_value():
        return int(amount)
    return None


def _when(value, epoch):
    if isinstance(value, datetime):
        return value
    if isinstance(value, date):
        return datetime.combine(value, datetime.min.time())
    s = _text(value)
    try:
        if re.fullmatch(r"[0-9]{4,5}(?:\.[0-9]+)?", s):
            return from_excel(float(s), epoch=epoch)
        if re.fullmatch(r"[0-9]{14}", s):
            return datetime.strptime(s, "%Y%m%d%H%M%S")
        s = re.sub(r"(:\d{1,2})\.\d+$", r"\1", s)
        s = re.sub(r"[/年.月]", "-", s)
        s = s.replace("日", "").replace("T", " ")
        parts = re.fullmatch(r"(\d{4})-(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?", s)
        if parts:
            return datetime(*(int(n or 0) for n in parts.groups()))
    except (ValueError, OverflowError):
        pass
    return None


def _kind(event, status):
    if _REVERSED.search(event + status):
        return None
    if "充值" in event or "圈存" in event:
        return "recharge"
    if "消费" in event or event in {"脱机流水上传", "支出", "扣款", "刷卡支付", "持卡人支付"}:
        return "expense"
    return None


def _records(sheets, year):
    found = False
    rows_seen = skipped = 0
    expenses, recharges = [], []
    for epoch, rows in sheets:
        fields = None
        sheet_expenses = []
        for row in rows:
            rows_seen += 1
            if rows_seen > _MAX_ROWS or len(row) > _MAX_COLS:
                raise LedgerError(_LIMIT)
            if not any(x is not None and x != "" for x in row):
                continue
            if fields is None or any(re.sub(r"[\s:]", "", _text(v)) in _COLUMNS["event"] for v in row):
                if header := _header(row):
                    fields, found = header, True
                    continue
            if fields is None:
                continue

            def cell(name):
                index = fields.get(name)
                return row[index] if index is not None and index < len(row) else None

            event = _text(cell("event"))
            when = _when(cell("time"), epoch)
            if not when and (not event or event.startswith(("合计", "共计", "总计", "小计"))):
                continue
            amount = _money(cell("amount"), fields.get("amount_cents"))
            kind = _kind(event, _text(cell("status")))
            if not when or when.year != year or not amount or not kind:
                skipped += 1
                continue
            stamp = when.strftime("%m%d%H%M%S")
            balance = _money(cell("balance"), fields.get("balance_cents"))
            if kind == "expense":
                sheet_expenses.append([stamp, _place(cell("place")), amount, balance])
            elif amount > 0:
                recharges.append([stamp, amount, balance])
            else:
                skipped += 1
        # Campus exports use positive debits. Also accept all-negative debit columns.
        negative_debits = all(item[2] < 0 for item in sheet_expenses)
        for entry in sheet_expenses:
            if entry[2] < 0 and not negative_debits:
                skipped += 1
                continue
            entry[2] = abs(entry[2])
            expenses.append(entry)
    if not found:
        raise LedgerError("未找到交易表头，请确认文件含有交易地点、交易金额、交易时间和交易事件四列。")
    if not expenses:
        raise LedgerError(f"没有找到 {year} 年的有效消费记录，请检查导出日期和交易类型。")
    expenses.sort(key=lambda x: x[0])
    recharges.sort(key=lambda x: x[0])
    places = {}
    for item in expenses:
        item[1] = places.setdefault(item[1], len(places))
    return {"places": list(places), "raw": expenses, "recharges": recharges, "skipped": skipped}


def parse_ledger(path: Path, year: int = 2026) -> dict:
    """Return anonymized transactions in chronological order, including same-second rows."""
    if type(year) is not int or not 1900 <= year <= 9999:
        raise LedgerError("请选择有效的四位年份。")
    try:
        with Path(path).open("rb") as source:
            data = source.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES:
            raise LedgerError("表格超过 8 MB，请缩小导出的时间范围。")
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", UserWarning)
            with closing(_sheets(data)) as sheets:
                return _records(sheets, year)
    except LedgerError:
        raise
    except Exception:
        # Parser diagnostics can include worksheet text and the source file path.
        raise LedgerError(_BAD_FILE) from None
