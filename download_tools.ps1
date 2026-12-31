$ErrorActionPreference = "Stop"
$toolsDir = "d:\Can lua 2.0\.android_tools"
New-Item -ItemType Directory -Force -Path $toolsDir | Out-Null

$jdkZip = Join-Path $toolsDir "jdk17.zip"
$buildToolsZip = Join-Path $toolsDir "build-tools.zip"
$platformZip = Join-Path $toolsDir "platform-34.zip"

if (-not (Test-Path $jdkZip) -or (Get-Item $jdkZip).Length -lt 1000000) {
    Write-Host "Downloading Portable OpenJDK 17..."
    curl.exe -f -L "https://aka.ms/download-jdk/microsoft-jdk-17.0.12-windows-x64.zip" -o $jdkZip
    if ($LASTEXITCODE -ne 0) { throw "Failed to download OpenJDK" }
}

if (-not (Test-Path $buildToolsZip) -or (Get-Item $buildToolsZip).Length -lt 1000000) {
    Write-Host "Downloading Android SDK Build-Tools 34.0.0..."
    curl.exe -f -L "https://dl.google.com/android/repository/build-tools_r34-windows.zip" -o $buildToolsZip
    if ($LASTEXITCODE -ne 0) { throw "Failed to download Build-Tools" }
}

if (-not (Test-Path $platformZip) -or (Get-Item $platformZip).Length -lt 1000000) {
    Write-Host "Downloading Android SDK Platform 34..."
    curl.exe -f -L "https://dl.google.com/android/repository/platform-34-ext7_r02.zip" -o $platformZip
    if ($LASTEXITCODE -ne 0) { throw "Failed to download Platform 34" }
}

Write-Host "All SDK archives downloaded successfully."
