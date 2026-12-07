param([switch]$PrepareOnly)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$base=Join-Path $env:LOCALAPPDATA 'ImpulsoDev'
$jdk=Get-ChildItem $base -Directory -ErrorAction SilentlyContinue | Where-Object Name -like 'jdk-17*' | Where-Object {Test-Path (Join-Path $_.FullName 'bin\javac.exe')} | Select-Object -First 1
if($jdk){$env:JAVA_HOME=$jdk.FullName}
if(!$env:JAVA_HOME -or !(Test-Path (Join-Path $env:JAVA_HOME 'bin\java.exe'))){throw 'JDK 17 ausente. Execute prepare-tools.ps1.'}
$java=& (Join-Path $env:JAVA_HOME 'bin\java.exe') --version
if(($java -join ' ') -notmatch '(?:openjdk|java)\s+(?:version\s+)?"?17\.'){throw 'Use JDK 17. Execute prepare-tools.ps1.'}
$gradle=Join-Path $base 'gradle-8.13\bin\gradle.bat'
if(!(Test-Path $gradle)){$cmd=Get-Command gradle.bat -ErrorAction SilentlyContinue;if(!$cmd){throw 'Gradle ausente. Execute prepare-tools.ps1.'};$gradle=$cmd.Source}
$androidUser=Join-Path $env:USERPROFILE '.android'
New-Item -ItemType Directory -Force -Path $androidUser|Out-Null
$keystore=Join-Path $androidUser 'debug.keystore'
$keytool=Join-Path $env:JAVA_HOME 'bin\keytool.exe'
if(!(Test-Path $keystore)){
 & $keytool -genkeypair -keystore $keystore -storepass android -keypass android -alias androiddebugkey -keyalg RSA -keysize 2048 -validity 10950 -dname 'CN=Android Debug,O=Android,C=US'
 if($LASTEXITCODE -ne 0){throw 'Falha ao criar chave de teste'}
}
$fingerprint=& $keytool '-J-Duser.language=en' '-J-Duser.country=US' -list -v -keystore $keystore -storepass android -alias androiddebugkey
if($LASTEXITCODE -ne 0){throw 'Nao foi possivel verificar assinatura de teste existente'}
$sha1=($fingerprint|Select-String 'SHA1:\s*([0-9A-F:]{59})'|Select-Object -First 1)
if(!$sha1){throw 'Impressao SHA-1 nao localizada'}
$sha1=$sha1.Matches[0].Groups[1].Value
Write-Output ('PACKAGE=br.com.impulso.local')
Write-Output ('SHA1='+$sha1)
$info=@('Package: br.com.impulso.local',"SHA-1 debug: $sha1",'Uso exclusivo para OAuth Android de teste. A assinatura de producao pode ser diferente.') -join [Environment]::NewLine
[IO.File]::WriteAllText((Join-Path $PSScriptRoot 'oauth-debug.txt'),$info,(New-Object Text.UTF8Encoding($false)))
if($PrepareOnly){Write-Output 'ASSINATURA DEBUG PRONTA';return}
$sdk=$env:ANDROID_HOME
if(!$sdk){$sdk=$env:ANDROID_SDK_ROOT}
if(!$sdk){$sdk=Join-Path $env:LOCALAPPDATA 'Android\Sdk'}
if(!(Test-Path (Join-Path $sdk 'platforms\android-35\android.jar'))){throw 'SDK Platform 35 ausente. Execute install-sdk.ps1 apos baixar os command-line tools oficiais.'}
if(!(Test-Path (Join-Path $sdk 'build-tools\35.0.0'))){throw 'Build Tools 35.0.0 ausente. Execute install-sdk.ps1.'}
$env:ANDROID_HOME=$sdk;$env:ANDROID_SDK_ROOT=$sdk
& $gradle --no-daemon :app:assembleDebug :app:signingReport
if($LASTEXITCODE -ne 0){throw 'Compilacao falhou.'}
$apk=Join-Path $PSScriptRoot 'app\build\outputs\apk\debug\app-debug.apk'
if(!(Test-Path $apk)){throw 'APK nao encontrado.'}
$signer=Join-Path $sdk 'build-tools\35.0.0\apksigner.bat'
& $signer verify --verbose --print-certs $apk
if($LASTEXITCODE -ne 0){throw 'Assinatura APK invalida'}
Write-Output ('APK='+$apk)
Write-Output ('SHA256 APK='+(Get-FileHash $apk -Algorithm SHA256).Hash)
