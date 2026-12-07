param([string]$Zip)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
$base=Join-Path $env:LOCALAPPDATA 'ImpulsoDev'
$jdk=Get-ChildItem $base -Directory -ErrorAction SilentlyContinue|Where-Object Name -like 'jdk-17*'|Where-Object {Test-Path (Join-Path $_.FullName 'bin\javac.exe')}|Select-Object -First 1
if(!$jdk){throw 'Execute prepare-tools.ps1 primeiro.'}
$env:JAVA_HOME=$jdk.FullName
$sdk=Join-Path $env:LOCALAPPDATA 'Android\Sdk'
$env:ANDROID_HOME=$sdk;$env:ANDROID_SDK_ROOT=$sdk
$cmd=Join-Path $sdk 'cmdline-tools\latest\bin\sdkmanager.bat'
if(!(Test-Path $cmd)){
 Write-Host 'Leia o contrato oficial do SDK na pagina do Google antes de continuar.'
 Start-Process 'https://developer.android.com/studio#command-line-tools-only'
 $accepted=Read-Host 'Se leu e concorda com os termos do Android SDK, digite ACEITO; qualquer outra resposta cancela'
 if($accepted -cne 'ACEITO'){Write-Host 'Cancelado. SDK nao instalado.';return}
 if(!$Zip){
  [xml]$repo=(Invoke-WebRequest -UseBasicParsing -TimeoutSec 30 'https://dl.google.com/android/repository/repository2-1.xml').Content
  $pkg=$repo.SelectSingleNode("//*[local-name()='remotePackage' and @path='cmdline-tools;latest']")
  $archive=$pkg.SelectSingleNode("*[local-name()='archives']/*[local-name()='archive'][*[local-name()='host-os']='windows']/*[local-name()='complete']")
  $name=[string]$archive.url;$sha=[string]$archive.checksum;$size=[long]$archive.size
  if($name -notmatch '^commandlinetools-win-[0-9]+_latest\.zip$' -or $sha -notmatch '^[a-fA-F0-9]{40}$' -or $size -le 0){throw 'Metadados do SDK invalidos'}
  $Zip=Join-Path $base $name
  if(!(Test-Path $Zip) -or (Get-Item $Zip).Length -ne $size -or (Get-FileHash $Zip -Algorithm SHA1).Hash -ine $sha){
   & curl.exe --fail --location --retry 2 --connect-timeout 15 --max-time 240 --silent --show-error -o "$Zip.part" ('https://dl.google.com/android/repository/'+$name)
   if($LASTEXITCODE -ne 0){throw 'Download SDK falhou'}
   if((Get-Item "$Zip.part").Length -ne $size -or (Get-FileHash "$Zip.part" -Algorithm SHA1).Hash -ine $sha){Remove-Item "$Zip.part";throw 'Download SDK nao confere com metadados oficiais'}
   Move-Item -Force "$Zip.part" $Zip
  }
 }else{
  if(!(Test-Path -LiteralPath $Zip)){throw 'ZIP nao encontrado'}
  $hash=Read-Host 'Informe o SHA-256 oficial do ZIP fornecido'
  if($hash -notmatch '^[a-fA-F0-9]{64}$' -or (Get-FileHash -LiteralPath $Zip -Algorithm SHA256).Hash -ine $hash){throw 'Checksum nao confere'}
 }
 $tmp=Join-Path $env:TEMP ('impulso-sdk-'+[guid]::NewGuid())
 New-Item -ItemType Directory -Path $tmp|Out-Null
 try{
  & tar.exe -xf $Zip -C $tmp
  if($LASTEXITCODE -ne 0 -or !(Test-Path (Join-Path $tmp 'cmdline-tools\bin\sdkmanager.bat'))){throw 'ZIP invalido'}
  $parent=Join-Path $sdk 'cmdline-tools'
  New-Item -ItemType Directory -Force -Path $parent|Out-Null
  if(Test-Path (Join-Path $parent 'latest')){throw 'Pasta latest ja existe; nao sera sobrescrita.'}
  Move-Item -LiteralPath (Join-Path $tmp 'cmdline-tools') -Destination (Join-Path $parent 'latest')
 }finally{Remove-Item -LiteralPath $tmp -Recurse -Force}
}
Write-Host 'Leia e responda aos termos exibidos pelo sdkmanager. Nenhuma aceitacao e automatizada.'
& $cmd "--sdk_root=$sdk" --licenses
if($LASTEXITCODE -ne 0){throw 'Licencas nao concluidas.'}
& $cmd "--sdk_root=$sdk" 'platforms;android-35' 'build-tools;35.0.0' 'platform-tools'
if($LASTEXITCODE -ne 0){throw 'Instalacao do SDK falhou.'}
& (Join-Path $PSScriptRoot 'build-apk.ps1')
