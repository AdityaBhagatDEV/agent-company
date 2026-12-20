<#
.SYNOPSIS
  Installs the agent company into a project: agents, workflows and the company docs.

.EXAMPLE
  ./install.ps1 -Target C:\code\my-project
  ./install.ps1 -Target C:\code\my-project -Force   # also replace files that already exist
#>
param(
    [Parameter(Mandatory = $true)][string]$Target,
    [switch]$Force
)

$ErrorActionPreference = 'Stop'
$source = Join-Path $PSScriptRoot 'template'

if (-not (Test-Path -LiteralPath $Target -PathType Container)) {
    throw "Target folder not found: $Target"
}
$Target = (Resolve-Path -LiteralPath $Target).Path

$copied = 0; $skipped = 0
Get-ChildItem -LiteralPath $source -Recurse -File -Force | ForEach-Object {
    $relative = $_.FullName.Substring($source.Length).TrimStart('\', '/')
    $destination = Join-Path $Target $relative
    # PROJECT.md is the project's own profile: never replaced once it exists.
    $isProfile = $relative -replace '\\', '/' -eq 'docs/company/PROJECT.md'
    if ((Test-Path -LiteralPath $destination) -and (-not $Force -or $isProfile)) {
        Write-Host "kept     $relative (already exists)"
        $skipped++
        return
    }
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $destination) | Out-Null
    Copy-Item -LiteralPath $_.FullName -Destination $destination -Force
    Write-Host "copied   $relative"
    $copied++
}

Write-Host ""
Write-Host "$copied copied, $skipped kept."
Write-Host "Next: fill in docs/company/PROJECT.md in $Target, then in Claude Code ask: run the board-meeting workflow."
