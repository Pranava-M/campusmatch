# Starts the CampusMatch backend on Windows, finding a JDK even when JAVA_HOME is not set.
#   .\run.ps1            -> mvnw spring-boot:run
#   .\run.ps1 test       -> mvnw test
# Looks for a JDK in: JAVA_HOME, VS Code's Java settings, "java" on PATH, and the usual install folders.

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

function Test-Jdk([string]$dir) {
    if ([string]::IsNullOrWhiteSpace($dir)) { return $false }
    return (Test-Path (Join-Path $dir 'bin\java.exe')) -and (Test-Path (Join-Path $dir 'bin\javac.exe'))
}

$candidates = New-Object System.Collections.Generic.List[string]
if ($env:JAVA_HOME) { $candidates.Add($env:JAVA_HOME) }

# JDKs set in VS Code user settings
$settings = Join-Path $env:APPDATA 'Code\User\settings.json'
if (Test-Path $settings) {
    $text = Get-Content $settings -Raw
    foreach ($key in @('java.jdt.ls.java.home', 'jdk.jdkhome', 'java.home')) {
        $m = [regex]::Match($text, '"' + [regex]::Escape($key) + '"\s*:\s*"([^"]+)"')
        if ($m.Success) { $candidates.Add(($m.Groups[1].Value -replace '\\\\', '\')) }
    }
}

# "java" on PATH (its folder is <jdk>\bin)
$javaCmd = Get-Command java -ErrorAction SilentlyContinue
if ($javaCmd) { $candidates.Add((Split-Path (Split-Path $javaCmd.Source))) }

# Usual install folders, newest first
$roots = @("$env:ProgramFiles\Java", "$env:ProgramFiles\Eclipse Adoptium", "$env:ProgramFiles\Microsoft",
           "$env:ProgramFiles\Zulu", "$env:ProgramFiles\Amazon Corretto", "$env:LOCALAPPDATA\Programs\Eclipse Adoptium")
foreach ($root in $roots) {
    if (Test-Path $root) {
        Get-ChildItem $root -Directory | Sort-Object Name -Descending | ForEach-Object { $candidates.Add($_.FullName) }
    }
}

$jdk = $candidates | Where-Object { Test-Jdk $_ } | Select-Object -First 1
if (-not $jdk) {
    Write-Host ''
    Write-Host 'No JDK found.' -ForegroundColor Red
    Write-Host 'Install Temurin JDK 21 from https://adoptium.net (tick "Set JAVA_HOME"), then run this again.' -ForegroundColor Yellow
    exit 1
}

$env:JAVA_HOME = $jdk
Write-Host "Using JDK: $jdk" -ForegroundColor Cyan
& (Join-Path $jdk 'bin\java.exe') -version

$goals = if ($args.Count -gt 0) { $args } else { @('spring-boot:run') }
& .\mvnw.cmd -e @goals
exit $LASTEXITCODE
