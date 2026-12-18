"""Desktop launcher. Only an isolated browser interacts with the university sign-in."""
from __future__ import annotations

import asyncio
import os
import queue
import threading
import tkinter as tk
import webbrowser
from pathlib import Path
from tkinter import filedialog, messagebox

from . import __version__
from .ledger import LedgerError, parse_ledger
from .render import ROOT, default_output, write_report

NAVY, INK, LIGHT = "#181637", "#28234d", "#fff6df"
SOFT, GOLD, CYAN, ERROR = "#d3cde9", "#ffd36e", "#95e5cc", "#ffae9d"
TITLE = "清华园，开饭啦！"
SITE = "https://card.tsinghua.edu.cn/userselftrade"
EXPORT_HINT = "在交易页点紫色「EXCEL导出」"
PHONE_TITLE = "手机请用浏览器打开 HTML"
PHONE_WARNING = "别用微信文件预览，否则动画和互动会失效。"
PHASES = {
    "login": "请在浏览器中登录", "network": "需要连接校园网", "vpn": "校外访问",
    "query": "正在查询全年交易", "export": "正在尝试导出 Excel",
    "download": "已收到 Excel 下载", "manual": "请在浏览器中完成下一步",
    "import": "正在读取所选 Excel", "generate": "正在生成离线报告",
}
BROWSER_STAGES = {"login", "network", "vpn", "query", "export", "manual"}

PRIVACY = """使用前请确认

本工具是个人制作的校园卡年报生成器，与清华大学没有隶属关系。请只处理本人或已获明确授权的交易记录。年报用于个人回顾，实际账务以学校记录为准。

登录与网络

• 只在浏览器的清华官方 HTTPS 页面输入账号、密码和验证码。检查域名为 tsinghua.edu.cn 或其真实子域名。遇到证书警告、陌生站点或索要密码的弹窗时立即停止。
• 程序不提供账号输入框，不采集或保存密码、验证码、浏览器 Cookie 或登录令牌。登录由学校完成。程序使用临时浏览器会话，检查页面地址、操作交易查询控件并接收本次导出的 Excel。不要在这个窗口处理其他事务。
• 校外可能需要学校 VPN。校园网、学校网站、VPN 客户端和浏览器各自处理网络请求并可能保留访问记录。请自行退出 VPN 和其他已登录的浏览器。程序不改变代理设置，不绕过认证。

保存在本机的内容

• 程序接收到的下载在系统临时目录中读取，结束或取消时清理。强制关机、文件占用等意外可能导致临时文件残留。
• 如果把 Excel 另存到自选文件夹，请在程序中选择该文件。程序只读取你选中的原件，不扫描下载目录，也不会删除你保存的副本。
• 报告在所选文件夹中保存，内含时间、地点、金额、余额、充值等敏感明细。HTML 不加密。请选私人、非同步文件夹，完整 HTML 只传给自己。
• 点「保存图片」会把当前页做成图片。图片也可能含有消费时间、金额或地点。发朋友圈前请先检查，遮住不想公开的内容。
• 本工具不上传账单或报告，不含统计上报。打开报告会调用系统浏览器，可能留有本地历史记录。删除年报请直接删除相应 HTML 及自己保存的副本。"""
GUIDE = """1　登录校园卡

自动模式会打开单独的 Edge 或 Chrome 窗口。先确认地址栏是清华官网，再输入校园网账号、密码并自行完成二次验证。登录后程序会尝试从首页返回交易记录查询页。

2　校外访问

打不开校园卡或连接超时时，在进度页点“校外 VPN”或“VPN 帮助”。若使用学校 VPN 客户端，在本人电脑完成连接，再点“回到交易页”。仅在网页中登录 VPN 不一定能让其他标签页访问校内服务。也可用 WebVPN 进入校园卡页面后自行导出。

3　核对查询与下载

登录后程序会尝试查询全年交易并导出。看到“正在尝试导出 Excel”时，请保持浏览器打开。只有出现“已收到 Excel 下载”，才说明程序收到了下载。
如果约 5 秒后仍未收到下载，请按屏幕上方的提示操作。网页已经弹出导出确认框时，请先确认。关闭提示条不会中断任务。
需要自行操作时，点进度页的“手动操作”。在“服务大厅 → 交易记录查询”将开始时间设为 2026/01/01、结束时间设为 2026/12/31，查询类型选“所有”。点“查询”，等结果出现后，在交易页点紫色「EXCEL导出」。自动模式最长等待 20 分钟。

4　选择已下载的 Excel

若浏览器将文件保存到其他文件夹，可按 Ctrl+J 查看下载位置。用 Alt+Tab 切回年报程序，在进度页点“选择已下载的 Excel”，从实际保存位置选取官网导出的 .xlsx 或 .xls。无需取消任务或重启程序。
已有账单时，也可直接在首页选“导入 Excel”。保留原始表头和格式即可，无需排序或另存为 CSV。

5　离线回看

电脑上会自动打开年报。以后双击 HTML 即可离线回看，无需再次登录。

6　手机请用浏览器打开 HTML

别用微信文件预览，否则动画和互动会失效。完整 HTML 含敏感明细，只传给自己。
在完成页点“打开保存文件夹”，把生成的 HTML 传到自己的手机。先把文件保存到本机，再从手机的文件管理器找到它，选择“打开方式”或“用其他应用打开”，选用支持本地 HTML 的浏览器。
上滑看下一页，下滑回上一页。长页先滚到边缘，再滑一次翻页。旧版 HTML 需要用新版程序重新导入 Excel 生成。

7　把喜欢的一页发到朋友圈

点年报顶部的「保存图片」，预览当前页。默认的“朋友圈竖图”是 3∶4 竖图，长榜单可选“完整页面”。点“保存 PNG”或长按图片保存。相册里找不到时，请查看浏览器下载记录。也可以在电脑上保存图片后传到手机。发朋友圈前，检查时间、金额和地点，遮住不想公开的信息。"""


def open_local(path: Path) -> bool:
    try:
        if os.name == "nt":
            os.startfile(str(path))
            return True
        return webbrowser.open(path.as_uri())
    except Exception:
        return False


class App:
    def __init__(self, root):
        self.root = root
        self.dest = default_output()
        self.active = self.closing = False
        self.events = queue.Queue()
        self.report = None
        self.settings = {}
        self.manual_hint = None
        self.browser_buttons = {}
        self.stage = None
        root.title(f"{TITLE}  |  2026 校园卡年度报告")
        root.configure(bg=NAVY)
        root.protocol("WM_DELETE_WINDOW", self.close)
        try:
            root.iconbitmap(str(ROOT / "assets" / "card.ico"))
        except tk.TclError:
            pass
        # Fit the window into small laptop displays, respecting Windows scaling.
        self.zoom = min(max(.84, root.winfo_fpixels("1i")/96),
                        (root.winfo_screenheight()-85)/650, (root.winfo_screenwidth()-24)/906)
        w,h = self.px(906),self.px(650)
        root.geometry(f"{w}x{h}+{(root.winfo_screenwidth()-w)//2}+{max(0,(root.winfo_screenheight()-h)//2-20)}")
        root.resizable(False,False)
        self.frame=tk.Frame(root,bg=NAVY)
        self.frame.pack(fill="both",expand=True)
        self.banner=None
        self.welcome()
        root.after(120,self.poll)
        root.after(160,self.load_banner)

    def px(self,v):
        return max(1,round(v*self.zoom))

    def font(self, size=15, bold=False):
        return ("Microsoft YaHei UI",-self.px(size),"bold" if bold else "normal")

    def place(self, widget,x,y,w,h):
        widget.place(x=round(x*self.zoom),y=round(y*self.zoom),width=self.px(w),height=self.px(h))
        return widget

    def text(self,x,y,w,h,words,size=15,color=LIGHT,bold=False,bg=NAVY,anchor="w"):
        return self.place(tk.Label(self.frame,text=words,font=self.font(size,bold),fg=color,bg=bg,
                             bd=0,padx=0,pady=0,justify="left",anchor=anchor,wraplength=self.px(w-3)),x,y,w,h)

    def button(self,x,y,w,h,words,action,primary=False,small=False):
        bg,fg=(GOLD,NAVY) if primary else (INK,LIGHT)
        btn=tk.Button(self.frame,text=words,command=action,relief="flat",bd=0,highlightthickness=0,
                      activebackground="#ffe3a4" if primary else "#423676",activeforeground=fg,
                      font=self.font(14 if small else 16,True),fg=fg,bg=bg,cursor="hand2",padx=0,pady=0)
        btn.bind("<Return>",lambda _e:btn.invoke())
        shade="#ffe4a0" if primary else "#3b3368"
        btn.bind("<Enter>",lambda _e:btn.configure(bg=shade))
        btn.bind("<Leave>",lambda _e:btn.configure(bg=bg))
        return self.place(btn,x,y,w,h)

    def load_banner(self):
        # Reuse the cover artwork shipped with the offline report.
        original=tk.PhotoImage(file=str(ROOT/"assets"/"hero.png"))
        step=max(1,round(original.width()/self.px(685)))
        small=original.subsample(step,step)
        self.banner=small
        self.show_art()

    def show_art(self):
        if self.banner:
            self.place(tk.Label(self.frame,image=self.banner,bg=INK,anchor="se",bd=0,padx=0,pady=0),0,0,310,332)

    def phone_notice(self, compact=False):
        if compact:
            self.place(tk.Frame(self.frame,bg=GOLD),22,454,266,117)
            self.text(36,465,238,35,PHONE_TITLE,18,NAVY,True,GOLD)
            self.text(36,502,238,56,PHONE_WARNING.replace("，","，\n"),15,NAVY,False,GOLD)
        else:
            self.place(tk.Frame(self.frame,bg=GOLD),350,165,516,86)
            self.text(367,171,482,37,PHONE_TITLE,22,NAVY,True,GOLD)
            self.text(367,209,482,32,PHONE_WARNING,16,NAVY,True,GOLD)

    def screen(self, phone_tip=False):
        self.hide_hint()
        self.browser_buttons.clear()
        self.stage = None
        for child in self.frame.winfo_children():
            child.destroy()
        self.place(tk.Frame(self.frame,bg=INK),0,0,310,650)
        self.show_art()
        self.text(28,354,260,29,"2026    /    校园卡年度报告",15,GOLD,True,INK)
        self.text(26,389,275,54,TITLE,28,LIGHT,True,INK)
        if phone_tip:
            self.phone_notice(compact=True)
        else:
            self.text(28,458,262,62,"一年的饭点、夜宵和热水，\n装进一份可以离线翻看的年报。",15,SOFT,False,INK)
        self.text(28,589,264,32,"非官方工具     ·     v"+__version__,13,SOFT,False,INK)
        self.button(350,583,135,35,"操作指南",lambda:self.details("使用指南",GUIDE),small=True)
        self.button(496,583,160,35,"隐私与使用说明",lambda:self.details("隐私与使用说明",PRIVACY),small=True)
        self.button(667,583,199,35,"项目与第三方许可",self.notices,small=True)

    def welcome(self):
        self.screen(phone_tip=True)
        self.text(348,24,520,51,"获取 2026 年账单",29,LIGHT,True)
        self.text(350,77,520,32,"年报根据 Excel 账单在本机离线生成，程序不会上传账单。",16,SOFT)
        for x,w,heading,accent in [(350,280,"从官网自动下载",GOLD),(644,222,"自己下载，离线导入",CYAN)]:
            self.place(tk.Frame(self.frame,bg=INK),x,128,w,204)
            self.place(tk.Frame(self.frame,bg=accent),x,128,w,3)
            self.text(x+15,143,w-27,31,heading,17,accent,True,INK)
        self.text(365,179,253,54,
                  "程序会打开浏览器。请你在清华官网\n用校园网账号登录并完成验证。",15,LIGHT,False,INK)
        self.text(365,239,253,81,
                  "程序会自动跳转到校园卡平台，\n通过官网的「EXCEL导出」\n下载全年账单。",15,LIGHT,False,INK)
        self.text(659,179,194,54,
                  "也可自行登录校园卡官网，\n手动下载全年账单。",15,LIGHT,False,INK)
        self.text(659,239,194,81,
                  "点击右下方「导入 Excel」\n选取文件，全程可离线，\n无需再次登录。",15,LIGHT,False,INK)
        self.text(350,343,518,37,"程序不收集或保存密码、验证码和登录令牌。",15,CYAN,True)
        self.text(350,387,397,28,"年报保存位置  ·  文件含消费明细，请妥善保管",14,SOFT,True)
        self.path_label=self.text(350,415,386,52,self.compact(self.dest),14)
        self.button(748,408,118,40,"更换位置",self.browse,small=True)
        self.text(350,468,517,36,"继续即表示已阅读并同意《隐私与使用说明》。",14,SOFT)
        self.button(350,512,280,52,"同意并打开校园卡官网",lambda:self.begin(None),True)
        self.button(644,512,222,52,"导入 Excel",self.choose)

    def compact(self,path,limit=44):
        s=str(path)
        return s if len(s)<=limit else s[:12]+"…"+s[-(limit-13):]

    def details(self,title,body):
        win=tk.Toplevel(self.root)
        win.title(title)
        win.configure(bg=NAVY)
        win.geometry(f"{self.px(730)}x{self.px(550)}+{self.root.winfo_x()+self.px(65)}+{self.root.winfo_y()+self.px(24)}")
        win.transient(self.root)
        box=tk.Text(win,wrap="char",font=self.font(15),bg=NAVY,fg=LIGHT,padx=22,pady=16,
                    selectbackground="#5c478c",spacing2=4,spacing3=4,relief="flat")
        scroll=tk.Scrollbar(win,command=box.yview)
        scroll.pack(side="right",fill="y")
        box.configure(yscrollcommand=scroll.set)
        box.insert("1.0",body)
        box.configure(state="disabled")
        box.pack(fill="both",expand=True)
        win.bind("<Escape>",lambda _e:win.destroy())
        win.focus_set()

    def notices(self):
        text = "\n\n".join((ROOT / name).read_text(encoding="utf-8")
                           for name in ("LICENSE", "THIRD_PARTY_NOTICES.txt"))
        self.details("项目与第三方许可", text)

    def browse(self):
        result=filedialog.askdirectory(title="选择私人年报文件夹",initialdir=str(self.dest if self.dest.exists() else Path.home()))
        if result:
            self.dest=Path(result)
            self.path_label.configure(text=self.compact(self.dest))

    def excel_file(self):
        return filedialog.askopenfilename(
            parent=self.root, title="选择清华校园卡导出的账单",
            filetypes=[("Excel 交易记录", "*.xlsx *.xls")],
        )

    def choose(self):
        filename = self.excel_file()
        if filename:
            self.begin(Path(filename))

    def hide_hint(self):
        if self.manual_hint is not None:
            self.manual_hint.destroy()
            self.manual_hint = None

    def show_hint(self, title, detail):
        # Independent of the main window, even when the latter is minimized.
        # No transient owner, focus change, modal grab or blocking wait.
        self.hide_hint()
        win = self.manual_hint = tk.Toplevel(self.root)
        win.withdraw()
        win.overrideredirect(True)
        win.attributes("-topmost", True)
        win.configure(bg=GOLD)
        win.bind("<Escape>", lambda _e: self.hide_hint())
        win.protocol("WM_DELETE_WINDOW", self.hide_hint)
        close = tk.Button(win, text="关闭 ×", command=self.hide_hint, bg=NAVY, fg=LIGHT,
                          activebackground=INK, activeforeground=LIGHT, relief="flat",
                          bd=0, highlightthickness=0, cursor="hand2", font=self.font(14, True),
                          padx=self.px(12), pady=self.px(6))
        close.pack(side="right", padx=self.px(12))
        body = tk.Frame(win, bg=GOLD)
        body.pack(side="left", padx=(self.px(16), 0), pady=self.px(8))
        for text, size, bold in ((title, 17, True), (detail, 14, False)):
            tk.Label(body, text=text, bg=GOLD, fg=NAVY, justify="left", anchor="w",
                     wraplength=self.px(475), font=self.font(size, bold),
                     padx=0, pady=self.px(1)).pack(fill="x")
        win.update_idletasks()
        x = max(0, (win.winfo_screenwidth() - win.winfo_reqwidth()) // 2)
        win.geometry(f"+{x}+{self.px(6)}")
        win.deiconify()

    def can_control_browser(self):
        return (self.active and not self.closing and not self.stop.is_set()
                and self.stage in BROWSER_STAGES and bool(self.browser_buttons))

    def set_controls(self):
        state = "normal" if self.can_control_browser() else "disabled"
        for button in self.browser_buttons.values():
            button.configure(state=state)

    def browser_action(self, action):
        if not self.can_control_browser():
            return
        if action != "import":
            if action != "manual":
                self.hide_hint()
            self.commands.put(action)
            return

        # Native file dialogs can run Tk callbacks while the picker is open.
        # A download, cancellation or replacement task may have won the race.
        original = self.commands
        self.hide_hint()
        filename = self.excel_file()
        if not filename or not self.can_control_browser() or original is not self.commands:
            return
        self.update_phase("import", "正在本机核对所选账单。你选择的原文件会保留。")
        self.commands.put(("import", Path(filename)))

    def update_phase(self, code, msg):
        self.stage = code
        self.set_controls()
        title = PHASES.get(code, "请稍候")
        if code == "manual":
            detail = msg
            if "2026/01/01" in msg:
                title = "请先确认查询条件"
                detail = "选 2026/01/01 至 2026/12/31 和“所有”，点“查询”，再点紫色「EXCEL导出」。"
            elif "EXCEL导出" in msg.upper():
                title = EXPORT_HINT
                detail = "如已有导出确认框，请先确认。下载后程序会自动继续。"
            self.show_hint(title, detail)
        else:
            self.hide_hint()
        self.phase.configure(text=title)
        self.status.configure(text=msg)
        if code == "generate":
            self.cancel_button.configure(state="disabled", text="正在保存")

    def progress(self, online):
        self.screen()
        self.text(350,31,515,30,"02      /      正在制作你的年度报告",15,CYAN,True)
        self.phase=self.text(348,70,530,49,"打开独立浏览器" if online else "在本机读取 Excel",26,LIGHT,True)
        self.status=self.text(350,124,516,114,"请稍候。程序不会接管或关闭你原来的浏览器。",16,LIGHT)
        if online:
            self.text(350,240,516,56,"请核对清华官网域名。登录后若停在首页，点“回到交易页”。\n校外请先按学校指引连接 VPN。",14,SOFT)
            for i,(key,label) in enumerate([("vpn","校外 VPN"),("help","VPN 帮助"),("webvpn","WebVPN")]):
                self.browser_buttons[key] = self.button(
                    350+175*i,304,163,42,label,lambda k=key:self.browser_action(k),small=True)
            for key,label,x,w in [("card","回到交易页",350,192),("retry","重试自动查询",554,148),
                                  ("manual","手动操作",714,152)]:
                self.browser_buttons[key] = self.button(
                    x,358,w,44,label,lambda k=key:self.browser_action(k),key=="card",key!="card")
            self.place(tk.Frame(self.frame,bg=INK),350,420,516,82)
            self.text(366,426,252,70,"Excel 已另存到其他文件夹？\n直接选择文件，无需重新登录。",14,LIGHT,False,INK)
            self.browser_buttons["import"] = self.button(
                627,439,222,44,"选择已下载的 Excel",lambda:self.browser_action("import"),True)
            self.set_controls()
        self.cancel_button=self.button(350,523,516,41,"取消并清理临时会话" if online else "取消",self.cancel)

    def begin(self,path):
        if self.active:return
        self.commands=queue.Queue()
        self.stop=threading.Event()
        self.active=True
        self.progress(path is None)
        self.worker=threading.Thread(target=self.work,args=(path,self.dest),daemon=False)
        self.worker.start()

    def work(self,path,dest):
        def emit(code,msg):self.events.put((code,msg))
        try:
            if path is None:
                from .browser import acquire, BrowserIssue, Cancelled
                try:
                    data=asyncio.run(acquire(self.commands,self.stop,emit))
                except Cancelled:
                    emit("cancel",None)
                    return
                except BrowserIssue as e:
                    emit("error",str(e))
                    return
            else:
                data=parse_ledger(path)
            if self.stop.is_set():
                emit("cancel",None)
                return
            emit("generate","正在把插画、配乐和你的消费故事放进一个 HTML 文件。")
            out=write_report(data,dest)
            rows=data["raw"]
            def day(row):
                return row[0][:2]+"/"+row[0][2:4]
            emit("done",(out,len(rows),len(data["recharges"]),data["skipped"],day(rows[0]),day(rows[-1])))
        except LedgerError as exc:
            emit("error",str(exc))
        except OSError:
            emit("error","文件操作未完成。请检查可写权限、磁盘空间和文件占用。若临时清理失败，请检查系统临时目录中本次生成的 campus-card- 文件夹。")
        except Exception:
            emit("error","本次操作未完成。请检查浏览器和网络，或手动导出后选择“导入 Excel”。")
        # Never send tracebacks, browser events, cookies, or worksheet content to the UI.

    def cancel(self):
        self.stop.set()
        self.hide_hint()
        self.set_controls()
        self.cancel_button.configure(state="disabled",text="正在关闭，请稍候")
        self.phase.configure(text="正在结束任务")
        self.status.configure(text="正在清理临时文件。已选的原始账单不会被删除。")

    def done(self,info):
        path,n,topups,skipped,first,last=info
        self.report=path
        self.screen()
        self.text(350,22,515,26,"03      /      已保存到本机",15,CYAN,True)
        self.text(348,52,520,44,"你的年报做好了",29,LIGHT,True)
        self.text(350,98,520,58,f"{n} 笔消费，{topups} 笔充值。首末消费日期为 {first} 至 {last}。"+(f"\n另有 {skipped} 条不在统计范围或未识别的记录。" if skipped else ""),15,SOFT)
        self.phone_notice()
        self.text(350,259,516,56,"上滑看下一页，下滑回上一页。点顶部「保存图片」，\n把当前页存入相册，也可以长按图片保存。",16,LIGHT)
        self.text(350,317,516,30,"发朋友圈前先检查图片。HTML 含敏感明细，只传给自己。",15,CYAN,True)
        self.text(350,359,516,27,"离线文件  ·  电脑上双击即可回看",15,GOLD,True)
        self.text(350,389,516,56,self.compact(path,62),14,LIGHT)
        self.button(350,454,246,48,"打开年报",lambda:open_local(path),True)
        self.button(609,454,257,48,"打开保存文件夹",lambda:open_local(path.parent))
        self.button(350,516,516,42,"返回首页",self.welcome,small=True)
        if not open_local(path):
            messagebox.showinfo("报告已保存","未能自动打开浏览器。请点击“打开保存文件夹”，双击 HTML 查看。")

    def poll(self):
        try:
            while True:
                code,msg=self.events.get_nowait()
                if code in ("done","cancel","error"):
                    self.hide_hint()
                    self.active=False
                    if self.closing:
                        self.root.destroy()
                        return
                    if code=="done":self.done(msg)
                    else:
                        self.welcome()
                        if code=="error":messagebox.showinfo("本次任务未完成",msg)
                elif self.active and not self.stop.is_set():
                    self.update_phase(code, msg)
        except queue.Empty:pass
        self.root.after(120,self.poll)

    def close(self):
        self.hide_hint()
        if not self.active:self.root.destroy()
        else:
            self.closing=True
            self.cancel()


def main():
    if os.name=="nt":
        import ctypes
        try:ctypes.windll.shcore.SetProcessDpiAwareness(1)
        except Exception:pass
    root=tk.Tk()
    root.report_callback_exception=lambda *_:messagebox.showerror("提示","界面操作未完成，请重试。",parent=root)
    App(root)
    root.mainloop()

