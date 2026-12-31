$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
$toolsDir = "d:\Can lua 2.0\.android_tools"
$appDir = "d:\Can lua 2.0\android_app"
$buildDir = "d:\Can lua 2.0\android_app\build_out"

New-Item -ItemType Directory -Force -Path $buildDir | Out-Null

# 1. Extract archives if not extracted using tar.exe
$jdkExtract = Join-Path $toolsDir "jdk"
if (-not (Test-Path (Join-Path $jdkExtract "done.txt"))) {
    Write-Host "Extracting JDK..."
    New-Item -ItemType Directory -Force -Path $jdkExtract | Out-Null
    tar.exe -xf (Join-Path $toolsDir "jdk17.zip") -C $jdkExtract
    Set-Content -Path (Join-Path $jdkExtract "done.txt") -Value "ok"
}

$btExtract = Join-Path $toolsDir "build-tools"
if (-not (Test-Path (Join-Path $btExtract "done.txt"))) {
    Write-Host "Extracting Build-Tools..."
    New-Item -ItemType Directory -Force -Path $btExtract | Out-Null
    tar.exe -xf (Join-Path $toolsDir "build-tools.zip") -C $btExtract
    Set-Content -Path (Join-Path $btExtract "done.txt") -Value "ok"
}

$platExtract = Join-Path $toolsDir "platform"
if (-not (Test-Path (Join-Path $platExtract "done.txt"))) {
    Write-Host "Extracting Platform 34..."
    New-Item -ItemType Directory -Force -Path $platExtract | Out-Null
    tar.exe -xf (Join-Path $toolsDir "platform-34.zip") -C $platExtract
    Set-Content -Path (Join-Path $platExtract "done.txt") -Value "ok"
}

# Locate binaries
$javacExe = Get-ChildItem -Path $jdkExtract -Filter "javac.exe" -Recurse | Select-Object -First 1 -ExpandProperty FullName
$javaHome = Split-Path (Split-Path $javacExe -Parent) -Parent
$javaExe = Join-Path $javaHome "bin\java.exe"
$keytoolExe = Join-Path $javaHome "bin\keytool.exe"
$jarExe = Join-Path $javaHome "bin\jar.exe"

$aapt2Exe = Get-ChildItem -Path $btExtract -Filter "aapt2.exe" -Recurse | Select-Object -First 1 -ExpandProperty FullName
$zipalignExe = Get-ChildItem -Path $btExtract -Filter "zipalign.exe" -Recurse | Select-Object -First 1 -ExpandProperty FullName
$d8Jar = Get-ChildItem -Path $btExtract -Filter "d8.jar" -Recurse | Select-Object -First 1 -ExpandProperty FullName
$apksignerJar = Get-ChildItem -Path $btExtract -Filter "apksigner.jar" -Recurse | Select-Object -First 1 -ExpandProperty FullName
$androidJar = Get-ChildItem -Path $platExtract -Filter "android.jar" -Recurse | Select-Object -First 1 -ExpandProperty FullName

$env:JAVA_HOME = $javaHome
$env:PATH = "$javaHome\bin;$env:PATH"

Write-Host "Using JAVA_HOME: $javaHome"
Write-Host "Using aapt2: $aapt2Exe"
Write-Host "Using android.jar: $androidJar"

# Clean build output
Remove-Item -Path "$buildDir\*" -Recurse -Force -ErrorAction SilentlyContinue
$genDir = Join-Path $buildDir "gen"
$objDir = Join-Path $buildDir "obj"
$dexDir = Join-Path $buildDir "dex"
New-Item -ItemType Directory -Force -Path $genDir, $objDir, $dexDir | Out-Null

# 2. Compile resources with aapt2
$resFlatZip = Join-Path $buildDir "res.zip"
& $aapt2Exe compile --dir "$appDir\src\main\res" -o $resFlatZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

# 3. Link resources and assets into unaligned APK + generate R.java
$unsignedApk = Join-Path $buildDir "unaligned.apk"
& $aapt2Exe link -o $unsignedApk `
    -I $androidJar `
    --manifest "$appDir\src\main\AndroidManifest.xml" `
    -A "$appDir\src\main\assets" `
    --java $genDir `
    $resFlatZip
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

# 4. Compile Java sources (R.java + MainActivity.java) targeting Java 8 bytecode
$rJava = Get-ChildItem -Path $genDir -Filter "R.java" -Recurse | Select-Object -First 1 -ExpandProperty FullName
$mainJava = "$appDir\src\main\java\vn\canlua\s24fe\MainActivity.java"

& $javacExe -encoding UTF-8 -source 1.8 -target 1.8 -bootclasspath $androidJar -cp $androidJar -d $objDir $rJava $mainJava
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

# 5. Convert .class files to classes.dex using d8.jar
$classFiles = Get-ChildItem -Path $objDir -Filter "*.class" -Recurse | Select-Object -ExpandProperty FullName
& $javaExe -cp $d8Jar com.android.tools.r8.D8 --lib $androidJar --min-api 24 --output $dexDir $classFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

# 6. Add classes.dex to unaligned.apk
Push-Location $dexDir
& $jarExe -uf $unsignedApk "classes.dex"
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "jar uf classes.dex failed" }
Pop-Location

# 7. Align APK with zipalign
$alignedApk = Join-Path $buildDir "aligned.apk"
& $zipalignExe -p -f -v 4 $unsignedApk $alignedApk | Out-Null
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

# 8. Generate signing keystore if not exists
$keystorePath = Join-Path $toolsDir "s24fe_release.jks"
if (-not (Test-Path $keystorePath)) {
    & $keytoolExe -genkeypair -v `
        -keystore $keystorePath `
        -alias s24fe_key `
        -keyalg RSA `
        -keysize 2048 `
        -validity 10000 `
        -storepass "socanlua2026" `
        -keypass "socanlua2026" `
        -dname "CN=So Can Lua 2.0, OU=Mobile, O=CanLua, L=AnGiang, ST=AG, C=VN"
}

# 9. Sign APK (v1 + v2 + v3 schemes for Android 14 / Samsung Galaxy S24 FE)
$finalApk = "d:\Can lua 2.0\SoCanLua_2.0_Samsung_S24FE.apk"
& $javaExe -jar $apksignerJar sign `
    --ks $keystorePath `
    --ks-key-alias s24fe_key `
    --ks-pass pass:socanlua2026 `
    --key-pass pass:socanlua2026 `
    --v1-signing-enabled true `
    --v2-signing-enabled true `
    --v3-signing-enabled true `
    --out $finalApk `
    $alignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed" }

# Verify APK signature
& $javaExe -jar $apksignerJar verify --verbose $finalApk

Copy-Item -Path $finalApk -Destination "d:\Can lua 2.0\So_Can_Lua_2.0.apk" -Force
Copy-Item -Path $finalApk -Destination "d:\Can lua 2.0\So_Can_Lua_2.0_BaoMat.apk" -Force
Remove-Item -Path "d:\Can lua 2.0\*.idsig" -Force -ErrorAction SilentlyContinue
Remove-Item -Path $buildDir -Recurse -Force -ErrorAction SilentlyContinue

# 10. Compile Windows 10/11 Desktop App (.exe) if source exists
$winSrc = "d:\Can lua 2.0\windows_app\Program.cs"
$cscExe = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if ((Test-Path $winSrc) -and (Test-Path $cscExe)) {
    & $cscExe /target:winexe /out:"d:\Can lua 2.0\SoCanLua_2.0_Windows.exe" /r:System.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll $winSrc
    Write-Host "SUCCESS! Windows 10/11 EXE built at: d:\Can lua 2.0\SoCanLua_2.0_Windows.exe"
}

Write-Host "SUCCESS! APK built at: $finalApk"
