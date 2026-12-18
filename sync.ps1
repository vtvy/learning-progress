<#
  Lấy tiến độ mới nhất từ hr-core + Obsidian → data/progress.json
    .\sync.ps1          chỉ sync (xem lại bằng: npm run dev)
    .\sync.ps1 -Push    sync rồi commit + push data lên GitHub
#>
param([switch]$Push)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

node scripts/sync.mjs
if ($LASTEXITCODE -ne 0) { throw "sync thất bại" }

if ($Push) {
  git add data/progress.json
  git diff --cached --quiet
  if ($LASTEXITCODE -eq 0) { Write-Host "Không có gì thay đổi."; exit 0 }
  git commit -m "chore(data): sync progress $(Get-Date -Format 'yyyy-MM-dd')"
  git push
}
