<#
.SYNOPSIS
    Generates SHA-256 checksums for a Eucord release package, optionally creates
    GitHub Releases, and uploads the manifest to the Eucord update server (PUT /release).

.EXAMPLE
    # 1) Sign in to GitHub CLI once:
    #    gh auth login
    # 2) Create releases and notify users:
    .\publish-release.ps1 -Version "1.4.2" -Repo "dusgunv/Eucord" -Notes "English UI, 13 bundled plugins, and install race fix."

.EXAMPLE
    # Using an already-uploaded GitHub Release (or allowlisted HTTPS) base URL:
    .\publish-release.ps1 -Version "1.4.2" -BaseUrl "https://github.com/dusgunv/Eucord/releases/download/updater-v1.4.2" -Notes "New release"
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[0-9A-Za-z._-]+$')]
    [string]$Version,

    [string]$Repo = "dusgunv/Eucord",
    [string]$BaseUrl = "",
    [string]$Notes = "",
    [string]$DistDir = "",
    [string]$Endpoint = "https://eucord-badges.camexilekod.workers.dev/release",
    [string]$AdminKeyPath = "$env:LOCALAPPDATA\Eucord\admin-key.txt",
    [switch]$DryRun
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if (-not $DistDir) {
    $parent = Split-Path -Parent $PSScriptRoot
    if (Test-Path (Join-Path $PSScriptRoot "dist")) {
        $DistDir = Join-Path $PSScriptRoot "dist"
    } elseif ($parent -and (Test-Path (Join-Path $parent "dist"))) {
        $DistDir = Join-Path $parent "dist"
    } else {
        $DistDir = Join-Path (Get-Location) "dist"
    }
}

$dllPath = Join-Path $DistDir "eucord.dll"
$exePath = Join-Path $DistDir "eucord.exe"
$installerPath = Join-Path $DistDir "EucordInstaller.exe"
$pluginsDir = Join-Path $DistDir "plugins"

if (-not (Test-Path $dllPath)) { throw "Not found: $dllPath" }
if (-not (Test-Path $exePath)) { throw "Not found: $exePath" }

$hasCustomBaseUrl = [bool]$BaseUrl
$tag = if ($Version.StartsWith("v")) { $Version } else { "v$Version" }
$updaterTag = "updater-$tag"
if (-not $BaseUrl) {
    if (-not $Repo) {
        throw "Please specify -Repo 'owner/repo' or -BaseUrl 'https://github.com/.../releases/download/$updaterTag'."
    }
    $BaseUrl = "https://github.com/$Repo/releases/download/$updaterTag"
}
$BaseUrl = $BaseUrl.TrimEnd('/')

function Get-AssetEntry([string]$FilePath, [string]$AssetName) {
    $hash = (Get-FileHash -Path $FilePath -Algorithm SHA256).Hash.ToLowerInvariant()
    $size = (Get-Item $FilePath).Length
    return [ordered]@{
        url    = "$BaseUrl/$AssetName"
        sha256 = $hash
        size   = $size
    }
}

$plugins = [ordered]@{}
$pluginFiles = @()
if (Test-Path $pluginsDir) {
    $pluginFiles = Get-ChildItem -Path $pluginsDir -Filter "*.js" -File | Sort-Object Name
    foreach ($pf in $pluginFiles) {
        $plugins[$pf.Name] = Get-AssetEntry $pf.FullName $pf.Name
    }
}

$manifest = [ordered]@{
    version = $Version
    dll     = Get-AssetEntry $dllPath "eucord.dll"
    exe     = Get-AssetEntry $exePath "eucord.exe"
}
if ($Notes) { $manifest["notes"] = $Notes }
if (Test-Path $installerPath) {
    $instUrl = if ($Repo -and -not $hasCustomBaseUrl) {
        "https://github.com/$Repo/releases/download/$tag/EucordInstaller.exe"
    } else {
        "$BaseUrl/EucordInstaller.exe"
    }
    $manifest["installerUrl"] = $instUrl
}
if ($plugins.Count -gt 0) { $manifest["plugins"] = $plugins }

$manifestJson = $manifest | ConvertTo-Json -Depth 6
Write-Host "Prepared manifest ($Version, $($plugins.Count) plugins):"
Write-Host $manifestJson

if ($Repo -and -not $DryRun -and -not $hasCustomBaseUrl) {
    $gh = Get-Command gh -ErrorAction SilentlyContinue
    if (-not $gh) { throw "GitHub CLI (gh) is not installed." }
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    & gh auth status *> $null
    $authExit = $LASTEXITCODE
    $ErrorActionPreference = $prevEap
    if ($authExit -ne 0) { throw "Sign in to GitHub first with 'gh auth login'." }

    if (-not (Test-Path $installerPath)) { throw "Not found: $installerPath" }
    $updaterAssets = @($dllPath, $exePath)
    foreach ($pf in $pluginFiles) { $updaterAssets += $pf.FullName }

    function Publish-GhRelease([string]$RelTag, [string]$Title, [string]$Body, [string[]]$Files, [switch]$Prerelease, [switch]$Latest) {
        & gh release view $RelTag --repo $Repo *> $null
        $existsExit = $LASTEXITCODE
        if ($existsExit -eq 0) {
            & gh release upload $RelTag @Files --repo $Repo --clobber
            if ($LASTEXITCODE -ne 0) { throw "Release upload failed: $RelTag" }
            if ($Latest) { & gh release edit $RelTag --repo $Repo --title $Title --notes $Body --latest }
            elseif ($Prerelease) { & gh release edit $RelTag --repo $Repo --title $Title --notes $Body --prerelease }
        } else {
            $args = @("release", "create", $RelTag) + $Files + @("--repo", $Repo, "--title", $Title, "--notes", $Body)
            if ($Prerelease) { $args += "--prerelease" }
            elseif ($Latest) { $args += "--latest" }
            & gh @args
        }
        if ($LASTEXITCODE -ne 0) { throw "Failed to create GitHub Release: $RelTag" }
    }

    Write-Host "Uploading auto-updater assets: $Repo ($updaterTag)..."
    $releaseNotes = if ($Notes) { $Notes } else { "Eucord $Version" }
    $updaterNotes = "SHA-256 verified files used by the automatic updater ($tag). No manual download is needed; to install, download ``EucordInstaller.exe`` from release **$tag**."
    $ErrorActionPreference = "Continue"
    Publish-GhRelease -RelTag $updaterTag -Title "Updater Assets ($tag)" -Body $updaterNotes -Files $updaterAssets -Prerelease

    Write-Host "Publishing main release (EucordInstaller.exe only): $Repo ($tag)..."
    Publish-GhRelease -RelTag $tag -Title "Eucord $Version" -Body $releaseNotes -Files @($installerPath) -Latest
    $ErrorActionPreference = $prevEap
}

if ($DryRun) {
    Write-Host "DryRun: manifest was not sent to the server."
    exit 0
}

if (-not (Test-Path $AdminKeyPath)) {
    throw "Admin key not found: $AdminKeyPath"
}
$adminKey = (Get-Content -Path $AdminKeyPath -Raw).Trim()
if ($adminKey.Length -lt 24) {
    throw "Admin key is invalid."
}

$utf8 = [System.Text.Encoding]::UTF8.GetBytes($manifestJson)
$resp = Invoke-RestMethod -Method Put -Uri $Endpoint -Headers @{
    "X-Eucord-Admin-Key" = $adminKey
} -ContentType "application/json; charset=utf-8" -Body $utf8

Write-Host "Manifest published: $($resp.release.version) ($Endpoint/version.json)"
