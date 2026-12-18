param([string]$Python = "", [switch]$SkipTests)
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot
if (-not $Python) {
    $Python = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"
    if (-not (Test-Path -LiteralPath $Python)) {
        & py -3.12 -m venv .venv
        if ($LASTEXITCODE) { throw "Python 3.12 with Tk and venv is required." }
    }
    & $Python -m pip install --disable-pip-version-check -r requirements-build.txt
    if ($LASTEXITCODE) { throw "Install failed." }
}
$env:PYTHONUTF8 = "1"
$env:PYTHONDONTWRITEBYTECODE = "1"
& $Python -B tools/sync_guide.py
if ($LASTEXITCODE) { throw "Failed to generate the user guide." }
& $Python -B tools/collect_notices.py
if ($LASTEXITCODE) { throw "Failed to collect notices." }
if (-not $SkipTests) {
    & $Python -B -m unittest discover -s tests -v
    if ($LASTEXITCODE) { throw "Tests failed." }
}
& $Python -B -m PyInstaller --noconfirm --log-level WARN --workpath build --distpath dist campus_card.spec
if ($LASTEXITCODE) { throw "Packaging failed." }
& $Python -B tools/release.py
if ($LASTEXITCODE) { throw "Release validation failed." }
Write-Output "Built Windows x64 binary, distribution archive, source archive and SHA256SUMS.txt in dist."

