# Starts the CampusMatch backend on Windows, finding a JDK even when JAVA_HOME is not set.
#   .\run.ps1            -> mvnw spring-boot:run
#   .\run.ps1 test       -> mvnw test
# Looks for a JDK 17-25 in: JAVA_HOME, VS Code's Java settings, "java" on PATH, the usual install folders.
# If none is found, downloads a portable Eclipse Temurin JDK 21 into %USERPROFILE%\.campusmatch\jdk-21
# (used only by this project; nothing is installed system-wide).

$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

$MinJava = 17
$MaxJava = 25   # Maven and Spring Boot 3.5 don't run reliably on newer Java yet

function Get-JdkMajor([string]$dir) {
    if ([string]::IsNullOrWhiteSpace($dir)) { return 0 }
    if (-not (Test-Path (Join-Path $dir 'bin\javac.exe'))) { return 0 }
    $release = Join-Path $dir 'release'
    if (-not (Test-Path $release)) { return 0 }
    $m = [regex]::Match((Get-Content $release -Raw), 'JAVA_VERSION="(\d+)')
    if ($m.Success) { return [int]$m.Groups[1].Value }
    return 0
}

function Test-Jdk([string]$dir) {
    $major = Get-JdkMajor $dir
    return ($major -ge $MinJava) -and ($major -le $MaxJava)
}

$portableRoot = Join-Path $env:USERPROFILE '.campusmatch\jdk-21'

$candidates = New-Object System.Collections.Generic.List[string]
if ($env:JAVA_HOME) { $candidates.Add($env:JAVA_HOME) }
if (Test-Path $portableRoot) {
    Get-ChildItem $portableRoot -Directory | ForEach-Object { $candidates.Add($_.FullName) }
}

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
    $found = $candidates | Where-Object { (Get-JdkMajor $_) -gt 0 } | ForEach-Object { "$_ (Java $(Get-JdkMajor $_))" }
    if ($found) { Write-Host "Skipping JDKs outside Java $MinJava-${MaxJava}: $($found -join ', ')" -ForegroundColor Yellow }
    Write-Host 'Downloading a portable Eclipse Temurin JDK 21 (about 190 MB, one time only)...' -ForegroundColor Cyan
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $ProgressPreference = 'SilentlyContinue'   # the progress bar makes downloads very slow in Windows PowerShell
    New-Item -ItemType Directory -Force -Path $portableRoot | Out-Null
    $zip = Join-Path $portableRoot 'temurin-21.zip'
    $url = 'https://api.adoptium.net/v3/binary/latest/21/ga/windows/x64/jdk/hotspot/normal/eclipse?project=jdk'
    Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
    Write-Host 'Unpacking...' -ForegroundColor Cyan
    Expand-Archive -Path $zip -DestinationPath $portableRoot -Force
    Remove-Item $zip
    $jdk = Get-ChildItem $portableRoot -Directory | Where-Object { Test-Jdk $_.FullName } | Select-Object -First 1 -ExpandProperty FullName
    if (-not $jdk) {
        Write-Host 'The download did not contain a usable JDK. Install Temurin JDK 21 from https://adoptium.net instead.' -ForegroundColor Red
        exit 1
    }
}

$env:JAVA_HOME = $jdk
Write-Host "Using JDK: $jdk" -ForegroundColor Cyan
& (Join-Path $jdk 'bin\java.exe') -version

if ($args.Count -gt 0) {
    # e.g. .\run.ps1 test
    & .\mvnw.cmd -e $args
    exit $LASTEXITCODE
}

# Build the app (tests are run separately with ".\run.ps1 test"), then start the jar.
Write-Host 'Building the backend...' -ForegroundColor Cyan
& .\mvnw.cmd -e -DskipTests package
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$jar = Get-ChildItem 'target' -Filter 'campusmatch-backend-*.jar' |
    Where-Object { $_.Name -notlike '*.original' } | Select-Object -First 1
Write-Host "Starting $($jar.Name) on http://localhost:8080 ..." -ForegroundColor Cyan
& (Join-Path $jdk 'bin\java.exe') '-Dnet.bytebuddy.experimental=true' -jar $jar.FullName
exit $LASTEXITCODE
