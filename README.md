# 清华园，开饭啦！ · 2026 校园卡年度报告

**Windows 64 位 · v1.1.0 · 非官方个人项目**

[下载 Windows 版（含使用说明）](https://github.com/aoshuany/tsinghua-card-yearbook/releases/latest/download/CampusCard2026-Windows-x64.zip) · [只下载 EXE](https://github.com/aoshuany/tsinghua-card-yearbook/releases/latest/download/CampusCard2026.exe) · [查看全部版本](https://github.com/aoshuany/tsinghua-card-yearbook/releases) · [反馈问题](https://github.com/aoshuany/tsinghua-card-yearbook/issues)

今年的第一顿吃在哪儿？哪家食堂最常去？最贵的一笔刷给了谁？用一份清华校园卡 Excel 账单，翻看你的食堂集章册、深夜小票、洗澡热水账单和全年消费总榜。还可以听配乐、玩记忆挑战，做一张自己的年度海报。

![年度报告封面，示例数据](docs/images/cover.png)

## 下载后怎么用

解压后双击 `CampusCard2026.exe`。只拿到 EXE 也可以直接运行，无需安装 Python、Excel 或插件。插画和配乐已内置。首次启动请稍候。

**你可以自己下载账单，也可以让程序帮你导出。** 两种方式都只根据 Excel 在本机离线生成年报。程序不收集或保存密码、验证码和登录令牌，不上传账单或报告。

![两种账单获取方式](docs/images/launcher.png)

### 方式一 · 自己登录，程序自动导出

1. 本机需安装 Microsoft Edge 或 Google Chrome。确认年报保存位置，阅读“隐私与使用说明”，点“同意并打开校园卡官网”。
2. 程序会在独立浏览器中打开[校园卡交易记录查询](https://card.tsinghua.edu.cn/userselftrade)。请你在清华官方 HTTPS 页面亲自登录校园网账号并完成验证。请核对地址栏，域名应为 `tsinghua.edu.cn` 或以 `.tsinghua.edu.cn` 结尾。遇到证书警告或陌生登录页，请停止操作。
3. 登录后，程序尝试自动返回交易页，查询 2026 年全年所有交易，并点击官网的“EXCEL导出”。如果还停在首页，点程序里的“回到交易页”。
4. 请保持浏览器和程序打开。约 5 秒仍未收到下载时，按屏幕上方的提示操作。若全年记录已经显示，直接点紫色的“EXCEL导出”即可。看到导出确认框时请先核对。
5. 专用浏览器的下载由程序直接接收。若已经另存到其他文件夹，可按 `Ctrl+J` 查看下载位置，再按 `Alt+Tab` 切回程序，点“选择已下载的 Excel”，无需重新登录。

**在校外打不开官网？** 按[学校 VPN 指南](https://its.tsinghua.edu.cn/1wzcycejdh_list.jsp?urltype=tree.TreeTempUrl&wbtreeid=1771)连接校园网，完成验证后点“回到交易页”。也可通过学校 WebVPN 手动导出。用完请自行断开 VPN。专用浏览器会话最长等待约 20 分钟。

### 方式二 · 手动下载，离线导入

已有账单时直接从第 3 步开始。导入和查看报告都可以断网完成。

1. 使用自己的浏览器登录[校园卡平台](https://card.tsinghua.edu.cn/userselftrade)，从“服务大厅”进入“交易记录查询”。
2. 开始时间填 `2026/01/01`，结束时间填 `2026/12/31`，查询类型选“所有”。点击“查询”，等结果出现后再点“EXCEL导出”。
3. 打开年报程序，在首页右下角点“导入 Excel”，选择官网原始 `.xlsx` 或 `.xls` 文件。请保留原始表头，不用另存为 CSV。

如果网站改版或日期被重置，请核对选项后手动导出。年末前导出的表格只包含当时已有的交易。可在完成页核对消费笔数和首末消费日期，之后随时重新生成。

## 怎样回看和分享

程序会自动打开年报。点“打开保存文件夹”即可找到 HTML。默认保存位置可以直接粘贴到文件资源管理器的地址栏。

`%USERPROFILE%\清华校园卡年报\2026`

更换过目录时，以完成页显示的位置为准。同名报告自动编号，不覆盖旧文件。以后双击 HTML，用支持 JavaScript 的浏览器就能离线回看。换电脑时只需复制这一个文件。

**请勿把整份 HTML 或 Excel 发到群里。** HTML 未加密，内含消费时间、地点、金额、余额和充值等个人明细。想分享时，建议从“我的年度海报”导出图片，先检查其中的信息。

![食堂集章册，示例数据](docs/images/stamps.png)

## 隐私和使用范围

- 本项目与清华大学没有隶属关系。请只处理本人或已获授权的账单。年报供个人回顾，实际账务以学校记录为准。演示图使用虚构数据。
- 自动模式只为访问官网和导出账单联网。程序识别交易页面、操作查询控件并接收文件，不读取登录表单内容，不导出 Cookie，不做统计上报。请勿在专用窗口处理其他事务。
- 程序不扫描个人下载目录。自动下载的临时账单在正常结束或取消时清理。异常中断后，系统临时目录可能留下本次 `campus-card-` 开头的文件夹。自行另存或手动导入的 Excel 不会被删除。
- 请使用私人、未开启云同步的文件夹。删除报告时一并处理自己的副本。学校网站、VPN、操作系统和浏览器可能各自保留访问记录。
- 此版本未签名。请从可信来源下载，可对照[发布页](https://github.com/aoshuany/tsinghua-card-yearbook/releases/latest)的 `SHA256SUMS.txt` 核对文件。遇到安全提示请先核实来源。程序内的“项目与第三方许可”可查看许可全文。

## 欢迎一起调试和改进

欢迎大家来帮忙找 Bug、复现问题、修改代码、补充说明、完善食堂分类，或设计新的趣味统计。不会编程也可以参与，告诉我们哪一步不顺手、你希望看到什么。

- [提交问题或建议](https://github.com/aoshuany/tsinghua-card-yearbook/issues/new/choose)时，请附程序版本、系统和浏览器版本、操作步骤、预期结果与实际现象。
- 欢迎 Fork [项目仓库](https://github.com/aoshuany/tsinghua-card-yearbook)，修改后提交 Pull Request。项目采用 MIT 许可。
- **请用虚构数据复现。不要上传真实账单、报告、登录截图、带参数的网址、验证码或网络日志。**

<!-- developer -->

## 开发者说明

欢迎从[贡献指南](CONTRIBUTING.md)开始。项目采用 [MIT 许可](LICENSE)，第三方组件沿用各自的[许可声明](THIRD_PARTY_NOTICES.txt)。报告插画由 AI 辅助生成，配乐由浏览器通过 Web Audio 在本机合成。

### 从源码运行

建议使用 Windows 上带 Tk 的 64 位 CPython 3.12。在项目根目录打开 PowerShell。首次安装需要访问 Python 包索引，自动导出使用本机浏览器，不必运行 `playwright install`。

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe main.py
```

命令行离线导入的示例路径需换成本人的文件和目录。省略 `--output` 会写入默认个人目录，去掉 `--no-open` 会自动打开报告。

```powershell
.\.venv\Scripts\python.exe main.py --input "D:\账单\校园卡.xlsx" --output "D:\我的年报" --no-open
.\.venv\Scripts\python.exe main.py --check-browser
```

单文件 EXE 也支持这两组参数。`--check-browser` 只测试独立浏览器能否启动，使用本地空白页面。命令行返回值为 0 时成功，2 表示未完成，3 表示浏览器自检没有通过。EXE 是无控制台程序，脚本调用时请等待进程退出并检查返回值。

### 数据与程序结构

| 文件 | 职责 |
| --- | --- |
| `main.py`、`campus_card/ui.py` | 图形界面、后台任务、隐私说明、取消、完成页和命令行入口 |
| `campus_card/browser.py` | 临时浏览器、跳转、VPN 入口、下载与清理。最长等待约 20 分钟 |
| `campus_card/portal.js` | 只在支持的交易页核对并操作可见控件。页面改版时优先检查这里 |
| `campus_card/ledger.py` | 按表头处理 .xlsx 与 .xls，提取日期、金额、消费地点、事件和可选余额 |
| `campus_card/render.py` | 注入最小所需流水、内嵌素材、生成新文件并保护已有报告 |
| `report/core.js`、`report/campus.js` | 食堂名录、清青归类、宿舍热水、金额汇总与食堂集章 |
| `report/story.js`、`report/extra.js`、`report/tour.js` | 数据故事、互动图表、趣味统计和海报 |
| `report/tracks.js`、`report/player.js`、`report/sound.js` | 按本次数据组织章节、翻页和 Web Audio 合成配乐 |
| `report/template.html`、`report/style.css`、`assets/` | 离线页面框架、排版、封面、插画与图标 |

- 每次只处理选中的工作簿。兼容官网导出工作表范围被错误标成 A1 的情况。单个文件上限 8 MiB，最多 32 个工作表、合计 50,000 行、每行 64 列。建议使用一份完整的原始导出，避免把相同流水复制到多个表。保留同秒发生的不同交易。
- 仅统计 2026 年，金额按整数分计算。充值单独记录，退款、冲正、失败、未识别事件等不计为消费。表中没有余额时保留空值。导出到 12 月 31 日不代表提前获得未来的交易。
- 食堂集章只采用 8 家学生食堂和 9 家教工餐厅的同一份名录。清青按可识别的商户名和别名归类，未指定窗口映射时不会用时间推断品牌。楼宇热水按区域和楼名匹配，单独标明的洗衣、饮水、电费等排除。未知地点保留在金额总榜。没有相应消费时部分趣味页会自动隐藏。
- 这一版的日期、文案和日历固定为 2026。扩展年份时同时核对浏览器查询区间、Python 年份、报告脚本和模板、界面文案及测试。

### 隐私边界

程序不接收账号密码或验证码，不读取登录表单值，不导出浏览器 Cookie、身份票据或登录状态，不生成网络日志、截图或遥测。浏览器由 Playwright 以独立临时会话启动，程序根据页面地址判断是否进入交易页，只在允许的交易页执行查询操作。在本机浏览器中的登录和学校服务本身都需要联网。请勿在专用窗口处理无关事务。

自动下载存放在本次独立的 `%TEMP%\campus-card-*` 文件夹，读取后清理文件并关闭会话。不遍历公共下载目录。手动导入不会修改原文件。意外中断后可能留下临时文件。浏览器、VPN、学校服务及操作系统的记录由各自管理。

报告只嵌入统计所需的时间、地点、金额、余额和充值信息，不嵌入源表、姓名列、学号列或卡号列。明细依然敏感，HTML 未加密，建议保存在私人非同步目录。不要在公开问题、源代码或发行包中附上任何真实账单、报告、用户截图、浏览器会话或登录跳转链接。

### 测试与构建

```powershell
.\.venv\Scripts\python.exe -B -m unittest discover -s tests -v
.\build.ps1
```

`build.ps1` 默认创建或复用 `.venv`，按 `requirements-build.txt` 安装构建依赖，从 README 前半段生成用户说明，收集第三方声明，执行测试，调用 PyInstaller 打包，再按文件清单生成并校验 ZIP。在已配好全部构建依赖的虚拟环境中，可用 `.\build.ps1 -Python "D:\venv\Scripts\python.exe"` 跳过安装。交付前请确保浏览器与图形界面测试均已运行，没有被跳过。

- `dist/CampusCard2026.exe` 为 Windows 单文件程序。
- `dist/CampusCard2026-Windows-x64.zip` 只含程序与用户说明，项目许可和第三方声明内置于 EXE。
- `dist/CampusCard2026-Source.zip` 只含源码、测试、构建脚本、文档和媒体。第三方依赖通过依赖清单安装。
- `dist/SHA256SUMS.txt` 列出 EXE 和 Windows 压缩包的摘要。可用 `Get-FileHash -Algorithm SHA256 .\dist\CampusCard2026.exe` 核对。

`campus_card.spec` 与 `tools/release.py` 都使用明确文件清单。新增素材后需同步更新。请只发送指定压缩包，不要直接压缩整个工作目录。若准备签名，请在签署 EXE 后重新运行 `.\.venv\Scripts\python.exe -B tools\release.py`，让发布包和摘要与签名后的程序一致。

#### 发布前核验

自动化测试使用虚构账单、离线模拟的身份认证、校园卡与 VPN 页面，不连接真实账户。请在获授权的个人电脑上分别验证校内直连和校外 VPN，确认真实网页显示的首末交易、笔数和金额与手动导出相符。遇到网页改版先用手动导入。当前构建未签名。
