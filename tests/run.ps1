param([int[]]$Widths=@(320,390,1280))
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
node (Join-Path $PSScriptRoot 'clock-test.cjs');if($LASTEXITCODE -ne 0){throw 'Falha no relogio compartilhado'}
& (Join-Path $PSScriptRoot 'privacy-rules.ps1')
$utf8=New-Object Text.UTF8Encoding($false)
Get-ChildItem -LiteralPath $root -File -Filter '*.js'|ForEach-Object {node --check $_.FullName;if($LASTEXITCODE -ne 0){throw ('Sintaxe invalida: '+$_.Name)}}
if(Get-Command javac -ErrorAction SilentlyContinue){
  $classDir=Join-Path $env:TEMP ('impulso-java-'+[guid]::NewGuid())
  New-Item -ItemType Directory -Path $classDir|Out-Null
  try{
    $src=Join-Path $root 'android\app\src\main\java\br\com\impulso\local'
    javac -encoding UTF-8 --release 17 -d $classDir (Join-Path $src 'ReminderClock.java') (Join-Path $src 'CloudRules.java') (Join-Path $PSScriptRoot 'ReminderClockTest.java') (Join-Path $PSScriptRoot 'CloudRulesTest.java') (Join-Path $src 'FileVerification.java') (Join-Path $PSScriptRoot 'FileVerificationTest.java')
    if($LASTEXITCODE -ne 0){throw 'Falha na compilacao de testes Java'}
    foreach($name in @('ReminderClockTest','CloudRulesTest','FileVerificationTest')){java -cp $classDir ('br.com.impulso.local.'+$name);if($LASTEXITCODE -ne 0){throw ('Falha '+$name)}}
  }finally{Remove-Item -LiteralPath $classDir -Recurse -Force}
}else{Write-Warning 'Java nao encontrado; testes Java nao executados.'}
foreach($case in @('planner','foundation','rank-system','system-navigation','system-design','layout-audit','interaction-audit','security-audit','restore-journal','vault-rehearsal','cloud-sync','sandbox-privacy','release-privacy','automatic-backup','adaptive-reminders','encrypted-backup','spiritual','behavior-patterns','daily-ritual','native-files','storage-resilience','status-integration','navigation-backup')){
 foreach($width in $Widths){
  $temp=Join-Path $env:TEMP ('impulso-regression-'+$case+'-'+$width+'-'+[guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $temp|Out-Null
  Get-ChildItem -LiteralPath $root -File|Where-Object Extension -in '.js','.html','.css'|Copy-Item -Destination $temp
  $f=Join-Path $temp 'index.html';$html=[IO.File]::ReadAllText($f);$test=[IO.File]::ReadAllText((Join-Path $PSScriptRoot ($case+'.html')))
  [IO.File]::WriteAllText($f,$html.Replace('</body>',$test+'</body>'),$utf8)
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'runner.cjs') -Destination $temp
  $env:IMPULSO_TEST_WIDTH=[string]$width
  Write-Output ("TESTE "+$case+" / "+$width+"px")
  node (Join-Path $temp 'runner.cjs')
  if($LASTEXITCODE -ne 0){throw ("Regressao encontrada: "+$temp)}
 }
}
Write-Output 'REGRESSAO APROVADA'
