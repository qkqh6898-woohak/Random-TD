<#
  새 작업 시작: 작업 브랜치를 만들고 docs/tasks/<작업명>/ 에 템플릿을 복사한다.
  사용 (VS Code 터미널, PowerShell, 저장소 폴더 안에서):
    powershell -ExecutionPolicy Bypass -File docs\ai-collab\new-task.ps1 -Name boss-wave
    powershell -ExecutionPolicy Bypass -File docs\ai-collab\new-task.ps1 -Name boss-wave -Writer Codex
    powershell -ExecutionPolicy Bypass -File docs\ai-collab\new-task.ps1 -Name boss-wave -Worktree
  -Type      feat(기본) 또는 fix
  -Writer    처음 쓰기 담당: Claude(기본) 또는 Codex
  -Worktree  옆 폴더(..\<저장소폴더>-<작업명>)에 따로 만든다 (병렬 모드)
#>
param(
  [Parameter(Mandatory = $true)]
  [ValidatePattern('^[a-z0-9][a-z0-9-]*$')]
  [string]$Name,
  [ValidateSet('feat', 'fix')]
  [string]$Type = 'feat',
  [ValidateSet('Claude', 'Codex')]
  [string]$Writer = 'Claude',
  [switch]$Worktree
)

$ErrorActionPreference = 'Stop'

function Invoke-Git {
  & git @args
  if ($LASTEXITCODE -ne 0) { throw "git $($args -join ' ') 실패 (종료 코드 $LASTEXITCODE)" }
}

$root = (& git rev-parse --show-toplevel 2>$null)
if ($LASTEXITCODE -ne 0 -or -not $root) { throw '저장소 폴더 안에서 실행하세요.' }
$root = $root.Trim()
Set-Location $root

if (& git status --porcelain) { throw '커밋하지 않은 변경이 있습니다. 먼저 커밋하거나 정리한 뒤 다시 실행하세요.' }

$branch = "$Type/$Name"
if (& git branch --list $branch) { throw "브랜치 $branch 가 이미 있습니다." }

Invoke-Git fetch origin main

if ($Worktree) {
  $repoName = Split-Path $root -Leaf
  $workDir = Join-Path (Split-Path $root -Parent) "$repoName-$Name"
  if (Test-Path $workDir) { throw "폴더 $workDir 가 이미 있습니다." }
  Invoke-Git worktree add -b $branch $workDir origin/main
} else {
  Invoke-Git switch -c $branch origin/main
  $workDir = $root
}

$templateDir = Join-Path $workDir 'docs/ai-collab/templates'
$taskDir = Join-Path $workDir "docs/tasks/$Name"
New-Item -ItemType Directory -Force -Path $taskDir | Out-Null

$utf8 = New-Object System.Text.UTF8Encoding($false)
foreach ($file in @('research.md', 'plan.md', 'review.md', 'gate-report.md')) {
  $text = [System.IO.File]::ReadAllText((Join-Path $templateDir $file), $utf8)
  $text = $text.Replace('{{TASK}}', $Name).Replace('{{BRANCH}}', $branch).Replace('{{WRITER}}', $Writer)
  [System.IO.File]::WriteAllText((Join-Path $taskDir $file), $text, $utf8)
}

Write-Host ''
Write-Host "브랜치: $branch"
Write-Host "작업 폴더: $workDir"
Write-Host "작업 문서: $taskDir"
Write-Host "쓰기 담당: $Writer"
if ($Worktree) {
  Write-Host ''
  Write-Host "새 창으로 열기:  code `"$workDir`""
  Write-Host "끝난 뒤 정리:    git worktree remove `"$workDir`""
}
