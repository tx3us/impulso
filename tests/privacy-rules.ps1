$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$base=Join-Path $root 'android\app\src\main'
[xml]$manifest=Get-Content (Join-Path $base 'AndroidManifest.xml') -Raw
$ns='http://schemas.android.com/apk/res/android'
$app=$manifest.manifest.application
if($app.GetAttribute('allowBackup',$ns) -ne 'false' -or $app.GetAttribute('fullBackupContent',$ns) -ne '@xml/backup_exclusions' -or $app.GetAttribute('dataExtractionRules',$ns) -ne '@xml/data_extraction_rules'){throw 'Backup manifest policy missing'}
[xml]$legacy=Get-Content (Join-Path $base 'res\xml\backup_exclusions.xml') -Raw
[xml]$modern=Get-Content (Join-Path $base 'res\xml\data_extraction_rules.xml') -Raw
$domains=@('root','file','database','sharedpref','external','device_root','device_file','device_database','device_sharedpref')
foreach($mode in @($legacy.'full-backup-content',$modern.'data-extraction-rules'.'cloud-backup',$modern.'data-extraction-rules'.'device-transfer')){
 foreach($domain in $domains){if(@($mode.exclude|Where-Object {$_.domain -eq $domain -and $_.path -eq '.'}).Count -ne 1){throw ('Missing exclusion '+$domain)}}
 if($mode.include){throw 'Unexpected backup inclusion'}
}
Write-Output 'PASS: Android backup exclusion policies.'
