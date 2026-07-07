$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$checks = @(
  @{
    Name = 'profile route'
    Path = Join-Path $root 'pages.json'
    Pattern = '"path"\s*:\s*"pages/profile/index"'
  }
  @{
    Name = 'bottom nav component'
    Path = Join-Path $root 'components/bottom-nav/bottom-nav.vue'
    Pattern = '<template>'
  }
  @{
    Name = 'home page bottom nav usage'
    Path = Join-Path $root 'pages/index/index.vue'
    Pattern = '<bottom-nav\s+current="home"\s*/>'
  }
  @{
    Name = 'profile page bottom nav usage'
    Path = Join-Path $root 'pages/profile/index.vue'
    Pattern = '<bottom-nav\s+current="profile"\s*/>'
  }
  @{
    Name = 'profile page nickname label'
    Path = Join-Path $root 'pages/profile/index.vue'
    Pattern = '\{\{\s*nickName\s*\}\}'
  }
  @{
    Name = 'profile page department label'
    Path = Join-Path $root 'pages/profile/index.vue'
    Pattern = '\{\{\s*departmentName\s*\}\}'
  }
  @{
    Name = 'profile page version label'
    Path = Join-Path $root 'pages/profile/index.vue'
    Pattern = '\{\{\s*versionName\s*\}\}'
  }
)

$failed = @()

foreach ($check in $checks) {
  if (-not (Test-Path -LiteralPath $check.Path)) {
    $failed += "$($check.Name): missing file $($check.Path)"
    continue
  }

  $content = Get-Content -LiteralPath $check.Path -Raw -Encoding UTF8
  if ($content -notmatch $check.Pattern) {
    $failed += "$($check.Name): pattern not found in $($check.Path)"
  }
}

if ($failed.Count -gt 0) {
  $failed | ForEach-Object { Write-Error $_ }
  throw "Bottom nav verification failed with $($failed.Count) issue(s)."
}

Write-Output 'Bottom nav verification passed.'
