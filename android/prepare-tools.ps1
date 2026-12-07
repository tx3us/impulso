$ErrorActionPreference='Stop'
[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
$base=Join-Path $env:LOCALAPPDATA 'ImpulsoDev'
New-Item -ItemType Directory -Force -Path $base|Out-Null
function FetchVerified($url,$zip,$sha){
 if((Test-Path $zip) -and (Get-FileHash $zip -Algorithm SHA256).Hash -ieq $sha){return}
 & curl.exe --fail --location --retry 2 --connect-timeout 15 --max-time 240 --silent --show-error -o "$zip.part" $url
 if($LASTEXITCODE -ne 0){throw "Download falhou: $url"}
 if((Get-FileHash "$zip.part" -Algorithm SHA256).Hash -ine $sha){Remove-Item "$zip.part";throw 'Checksum invalido'}
 Move-Item -Force "$zip.part" $zip
}
$gradle=Join-Path $base 'gradle-8.13'
if(!(Test-Path (Join-Path $gradle 'bin\gradle.bat'))){
 Write-Output 'Baixando Gradle 8.13 (checksum oficial)'
 $zip=Join-Path $base 'gradle-8.13-bin.zip'
 FetchVerified 'https://downloads.gradle.org/distributions/gradle-8.13-bin.zip' $zip '20f1b1176237254a6fc204d8434196fa11a4cfb387567519c61556e8710aed78'
 & tar.exe -xf $zip -C $base
 if($LASTEXITCODE -ne 0){throw 'Extracao Gradle falhou'}
}
Write-Output ('GRADLE='+$gradle)
$jdk=Get-ChildItem $base -Directory | Where-Object Name -like 'jdk-17*' | Where-Object {Test-Path (Join-Path $_.FullName 'bin\javac.exe')} | Select-Object -First 1
if(!$jdk){
 Write-Output 'Baixando Temurin JDK 17'
 $asset=Invoke-RestMethod 'https://api.adoptium.net/v3/assets/latest/17/hotspot?architecture=x64&image_type=jdk&os=windows&vendor=eclipse'
 $pkg=@($asset)[0].binary.package
 if(!$pkg.link -or $pkg.checksum -notmatch '^[0-9a-fA-F]{64}$'){throw 'Metadados JDK invalidos'}
 $zip=Join-Path $base 'temurin17.zip'
 FetchVerified $pkg.link $zip $pkg.checksum
 & tar.exe -xf $zip -C $base
 if($LASTEXITCODE -ne 0){throw 'Extracao JDK falhou'}
 $jdk=Get-ChildItem $base -Directory | Where-Object Name -like 'jdk-17*' | Where-Object {Test-Path (Join-Path $_.FullName 'bin\javac.exe')} | Select-Object -First 1
}
if(!$jdk){throw 'JDK nao localizado'}
$env:JAVA_HOME=$jdk.FullName
& (Join-Path $env:JAVA_HOME 'bin\java.exe') -version
& (Join-Path $gradle 'bin\gradle.bat') --version
Write-Output ('JDK17='+$jdk.FullName)
Write-Output 'FERRAMENTAS VERIFICADAS'
