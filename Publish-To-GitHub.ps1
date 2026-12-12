[CmdletBinding()]
param(
    [string]$ZipPath = "",
    [string]$RepoName = "microbit-hardware-kit",
    [switch]$OpenDiscordLogin
)

$ErrorActionPreference = "Stop"

function Stop-WithHelp([string]$Message) {
    Write-Host "`nERROR: $Message" -ForegroundColor Red
    Write-Host "`nRequirements: Git for Windows and GitHub CLI (gh)."
    Write-Host "Install GitHub CLI with: winget install --id GitHub.cli -e"
    Write-Host "Install Git with:        winget install --id Git.Git -e"
    exit 1
}

if ([string]::IsNullOrWhiteSpace($ZipPath)) {
    $candidates = @(
        (Join-Path $PSScriptRoot "Microbit-Hardware-Kit.zip"),
        (Join-Path (Split-Path $PSScriptRoot -Parent) "Microbit-Hardware-Kit.zip")
    )
    foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath $candidate -PathType Leaf) {
            $ZipPath = $candidate
            break
        }
    }
}

if ([string]::IsNullOrWhiteSpace($ZipPath) -or -not (Test-Path -LiteralPath $ZipPath -PathType Leaf)) {
    Stop-WithHelp "Could not find the ZIP. Run with -ZipPath 'C:\path\to\Microbit-Hardware-Kit.zip'."
}

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Stop-WithHelp "Git was not found in PATH. Install Git for Windows, reopen PowerShell, and rerun this script."
}
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Stop-WithHelp "GitHub CLI (gh) was not found in PATH. Install it, reopen PowerShell, and rerun this script."
}

if ($OpenDiscordLogin) {
    # Opens the official Discord login page only. This script does not collect or handle Discord credentials.
    Start-Process "https://discord.com/login"
}

Write-Host "Checking GitHub authentication..." -ForegroundColor Cyan
& gh auth status --hostname github.com *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Host "GitHub CLI needs authorization. A browser-based sign-in will open." -ForegroundColor Yellow
    & gh auth login --hostname github.com --git-protocol https --web
    if ($LASTEXITCODE -ne 0) {
        Stop-WithHelp "GitHub authentication did not complete. Run 'gh auth login' and try again."
    }
}

& gh auth setup-git
if ($LASTEXITCODE -ne 0) {
    Stop-WithHelp "GitHub CLI could not configure Git authentication."
}

$owner = (& gh api user --jq .login).Trim()
$userId = (& gh api user --jq .id).Trim()
if ([string]::IsNullOrWhiteSpace($owner) -or [string]::IsNullOrWhiteSpace($userId)) {
    Stop-WithHelp "Could not read your GitHub account identity."
}

if ($RepoName -notmatch '^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$') {
    Stop-WithHelp "RepoName contains unsupported characters. Use letters, numbers, dots, underscores, or hyphens."
}

$fullRepo = "$owner/$RepoName"
& gh repo view $fullRepo --json name *> $null
if ($LASTEXITCODE -eq 0) {
    Stop-WithHelp "The repository $fullRepo already exists. Choose another -RepoName; this script will not overwrite an existing repository."
}

Write-Host "`nGitHub account: $owner" -ForegroundColor Cyan
Write-Host "A NEW PUBLIC repository will be created: $fullRepo" -ForegroundColor Yellow
Write-Host "MakeCode loads public GitHub-hosted extensions directly from their repository."
$confirmation = Read-Host "Continue and publish this project? (Y/N)"
if ($confirmation -notmatch '^[Yy]$') {
    Write-Host "Cancelled. No repository was created." -ForegroundColor Yellow
    exit 0
}

$resolvedZip = (Resolve-Path -LiteralPath $ZipPath).Path
$extractRoot = Join-Path $env:TEMP ("microbit-hardware-kit-" + [guid]::NewGuid().ToString("N"))
$documents = [Environment]::GetFolderPath("MyDocuments")
$installPath = Join-Path $documents "Microbit-Hardware-Kit"

if (Test-Path -LiteralPath $installPath) {
    Stop-WithHelp "The destination '$installPath' already exists. Rename or move it first; nothing was deleted."
}

try {
    New-Item -ItemType Directory -Path $extractRoot -Force | Out-Null
    Write-Host "Extracting project ZIP..." -ForegroundColor Cyan
    Expand-Archive -LiteralPath $resolvedZip -DestinationPath $extractRoot -Force

    $sourceRoot = Join-Path $extractRoot "Microbit-Hardware-Kit"
    if (-not (Test-Path -LiteralPath (Join-Path $sourceRoot "pxt.json") -PathType Leaf)) {
        Stop-WithHelp "The ZIP does not contain Microbit-Hardware-Kit\pxt.json."
    }

    Copy-Item -LiteralPath $sourceRoot -Destination $installPath -Recurse

    Push-Location $installPath
    try {
        Write-Host "Preparing local Git repository..." -ForegroundColor Cyan
        & git init
        if ($LASTEXITCODE -ne 0) { Stop-WithHelp "git init failed." }
        & git branch -M main
        if ($LASTEXITCODE -ne 0) { Stop-WithHelp "Could not set the local branch to main." }

        & git config user.name $owner
        & git config user.email "$userId+$owner@users.noreply.github.com"
        & git add --all
        if ($LASTEXITCODE -ne 0) { Stop-WithHelp "git add failed." }

        & git commit -m "Initial MakeCode micro:bit hardware kit"
        if ($LASTEXITCODE -ne 0) { Stop-WithHelp "git commit failed. Check your Git installation and retry." }

        Write-Host "Creating public GitHub repository and pushing source..." -ForegroundColor Cyan
        & gh repo create $fullRepo --public --source . --remote origin --push --description "Modular MakeCode micro:bit hardware drivers and graphics engine"
        if ($LASTEXITCODE -ne 0) {
            Stop-WithHelp "GitHub repository creation or push failed. Your local project remains at '$installPath'."
        }
    }
    finally {
        Pop-Location
    }

    Write-Host "`nSUCCESS!" -ForegroundColor Green
    Write-Host "Local project: $installPath"
    Write-Host "GitHub repo:   https://github.com/$fullRepo"
    Write-Host "`nIn MakeCode: Gear icon > Extensions > paste this URL:"
    Write-Host "https://github.com/$fullRepo" -ForegroundColor Cyan
    Write-Host "`nThe repository is public because MakeCode needs to fetch the extension from GitHub."
}
finally {
    if (Test-Path -LiteralPath $extractRoot) {
        Remove-Item -LiteralPath $extractRoot -Recurse -Force
    }
}
